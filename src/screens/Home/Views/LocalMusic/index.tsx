import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import Input from '@/components/common/Input'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import { updateSetting } from '@/core/common'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { downloadedMusicPath, existsFile, privateDownloadedMusicPath, selectManagedFolder, type FileType } from '@/utils/fs'
import { readMetadata, scanAudioFiles } from '@/utils/localMediaMetadata'
import { toast } from '@/utils/tools'
import { buildLocalMusicInfo, buildLocalMusicInfoByFilePath } from '../Mylist/MyList/listAction'

const LOCAL_LIST_ID = 'local_music_library'

const parseFolders = (value: string): string[] => {
  try {
    const paths: unknown = JSON.parse(value)
    return Array.isArray(paths) ? [...new Set(paths.filter((path): path is string => typeof path == 'string' && !!path))] : []
  } catch {
    return []
  }
}

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const configuredDownloadPath = useSettingValue('download.dir')
  const savedFolders = useSettingValue('localMusic.paths')
  const selectedFolders = useMemo(() => parseFolders(savedFolders), [savedFolders])
  const playMusic = usePlayMusicInfo()
  const [active, setActive] = useState(commonState.navActiveId == 'nav_local_music')
  const [query, setQuery] = useState('')
  const [tracks, setTracks] = useState<LX.Music.MusicInfoLocal[]>([])
  const visibleTracks = useMemo(() => {
    const text = query.trim().toLocaleLowerCase()
    return text ? tracks.filter(track => (track.name + ' ' + track.singer).toLocaleLowerCase().includes(text)) : tracks
  }, [query, tracks])
  const [failedPaths, setFailedPaths] = useState<string[]>([])
  const [scanning, setScanning] = useState(false)
  const [manageFolders, setManageFolders] = useState(false)
  const scanId = useRef(0)
  const choosingFolder = useRef(false)
  const startingPlayback = useRef(false)
  const metadataCache = useRef(new Map<string, { modified: number, track: LX.Music.MusicInfoLocal }>())
  const downloadFolders = useMemo(() => configuredDownloadPath
    ? [configuredDownloadPath]
    : [downloadedMusicPath, privateDownloadedMusicPath], [configuredDownloadPath])
  const defaultDownloadFolder = downloadFolders[0]
  const actionBackground = { backgroundColor: theme['c-primary-light-200-alpha-700'] }
  const actionColor = theme['c-primary-font']
  const invalidateScan = useCallback(() => { scanId.current++ }, [])

  const refresh = useCallback(async(force = false) => {
    const id = ++scanId.current
    const current = () => id == scanId.current
    setScanning(true)
    try {
      const files = new Map<string, FileType>()
      const errors: string[] = []
      for (const folder of new Set([...downloadFolders, ...selectedFolders])) {
        if (!current()) return
        try {
          if (downloadFolders.includes(folder) && !await existsFile(folder)) continue
          for (const file of await scanAudioFiles(folder, true)) files.set(file.path, file)
        } catch {
          errors.push(folder)
        }
      }

      const library = [...files.values()].sort((a, b) => a.name.localeCompare(b.name))
      const cache = new Map<string, { modified: number, track: LX.Music.MusicInfoLocal }>()
      const result: LX.Music.MusicInfoLocal[] = []
      for (let index = 0; index < library.length; index += 8) {
        if (!current()) return
        const batch = await Promise.all(library.slice(index, index + 8).map(async(file) => {
          const cached = metadataCache.current.get(file.path)
          if (!force && file.lastModified > 0 && cached?.modified == file.lastModified) {
            cache.set(file.path, cached)
            return cached.track
          }
          const metadata = await readMetadata(file.path).catch(() => null)
          const fallback = buildLocalMusicInfoByFilePath(file)
          if (!metadata) return fallback
          const track = buildLocalMusicInfo(file.path, { ...metadata, name: metadata.name || fallback.name })
          cache.set(file.path, { modified: file.lastModified, track })
          return track
        }))
        result.push(...batch)
      }
      if (!current()) return
      metadataCache.current = cache
      setTracks(result)
      setFailedPaths(errors)
    } finally {
      if (current()) setScanning(false)
    }
  }, [downloadFolders, selectedFolders])

  useEffect(() => {
    const onNavigation = (id: typeof commonState.navActiveId) => { setActive(id == 'nav_local_music') }
    global.state_event.on('navActiveIdUpdated', onNavigation)
    return () => { global.state_event.off('navActiveIdUpdated', onNavigation) }
  }, [])

  useEffect(() => {
    if (active) void refresh()
    return invalidateScan
  }, [active, invalidateScan, refresh])

  const addFolder = async() => {
    if (choosingFolder.current) return
    choosingFolder.current = true
    try {
      const folder = await selectManagedFolder(true)
      if (folder && !selectedFolders.includes(folder.path) && !downloadFolders.includes(folder.path)) {
        updateSetting({ 'localMusic.paths': JSON.stringify([...selectedFolders, folder.path]) })
      }
    } catch {
      toast(t('toast_scan_local_failed'))
    } finally {
      choosingFolder.current = false
    }
  }

  const play = async(index: number) => {
    if (startingPlayback.current) return
    startingPlayback.current = true
    try {
      await setTempList(LOCAL_LIST_ID, visibleTracks)
      await playList(LIST_IDS.TEMP, index)
    } catch {
      toast(t('local_music_play_failed'))
    } finally {
      startingPlayback.current = false
    }
  }

  if (!active) return null
  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text>{t('local_music_count', { count: tracks.length })}</Text>
        <Button style={[styles.action, styles.highlight, actionBackground]} disabled={scanning} onPress={() => { void refresh(true) }}>
          <Text color={actionColor}>{t('local_music_rescan')}</Text>
        </Button>
        <Button style={[styles.action, styles.highlight, actionBackground]} onPress={() => { setManageFolders(!manageFolders) }}>
          <Text color={actionColor}>{t(manageFolders ? 'local_music_hide_folders' : 'local_music_folders')}</Text>
        </Button>
      </View>
      {manageFolders && (
        <View>
          <Text style={styles.action} size={12} numberOfLines={2}>{t('dl_dir')} · {defaultDownloadFolder}</Text>
          <FlatList
            style={styles.folders}
            data={selectedFolders}
            keyExtractor={path => path}
            renderItem={({ item: path }) => (
              <View style={styles.folder}>
                <Text style={styles.name} size={12} numberOfLines={2}>{path}</Text>
                <Button style={styles.action} onPress={() => { updateSetting({ 'localMusic.paths': JSON.stringify(selectedFolders.filter(folder => folder != path)) }) }}>
                  <Text color={actionColor}>{t('local_music_remove_folder')}</Text>
                </Button>
              </View>
            )}
          />
          <Button style={[styles.action, styles.addFolder, styles.highlight, actionBackground]} onPress={() => { void addFolder() }}>
            <Text color={actionColor}>{t('local_music_add_folder')}</Text>
          </Button>
        </View>
      )}
      <View style={styles.search}>
        <Input placeholder={t('local_music_search')} value={query} onChangeText={setQuery} clearBtn />
      </View>
      {!!failedPaths.length && <Text style={styles.action} size={12}>{t('local_music_folder_errors', { count: failedPaths.length })}</Text>}
      <FlatList
        data={visibleTracks}
        keyExtractor={track => track.id}
        refreshing={scanning}
        onRefresh={() => { void refresh(true) }}
        ListEmptyComponent={<Text style={styles.action}>{t(scanning ? 'local_music_scanning' : query.trim() ? 'local_music_no_matches' : 'local_music_empty')}</Text>}
        renderItem={({ item, index }) => (
          <Button style={styles.track} onPress={() => { void play(index) }}>
            <View style={styles.name}>
              <Text numberOfLines={1} color={playMusic.musicInfo?.id == item.id ? theme['c-primary-font-active'] : undefined}>{item.name}</Text>
              {!!item.singer && <Text numberOfLines={1} size={12}>{item.singer}</Text>}
            </View>
            <Text size={12}>{item.interval}</Text>
          </Button>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingHorizontal: 12, gap: 4 },
  folders: { maxHeight: 160 },
  search: { flexDirection: 'row', paddingHorizontal: 12 },
  folder: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12 },
  action: { paddingHorizontal: 12, paddingVertical: 9 },
  highlight: { borderRadius: 5 },
  addFolder: { marginHorizontal: 12, marginBottom: 6 },
  track: { flexDirection: 'row', alignItems: 'center', padding: 12, minHeight: 48 },
  name: { flex: 1, marginRight: 10 },
})
