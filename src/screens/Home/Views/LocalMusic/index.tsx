import PositionedList from '@/components/common/PositionedList'
import { useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import { useHomeQuery } from '../../HeaderSearch'
import Text from '@/components/common/Text'
import { useTrackLabel } from '@/components/common/useTrackLabel'
import TrackArtwork from '@/components/common/TrackArtwork'
import { LIST_IDS } from '@/config/constant'
import { updateSetting } from '@/core/common'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useNavActiveId } from '@/store/common/hook'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { selectManagedFolder } from '@/utils/fs'
import { toast } from '@/utils/tools'
import { useLocalLibrary } from './useLocalLibrary'

const LocalTrackText = ({ track, active }: { track: LX.Music.MusicInfoLocal, active: boolean }) => {
  const theme = useTheme()
  const label = useTrackLabel(track)
  return (
    <View style={[styles.name, styles.trackTitle]}>
      <Text numberOfLines={1} color={active ? theme['c-primary-font-active'] : undefined}>{label.name}</Text>
      {!!label.singer && <Text numberOfLines={1} size={12} color={theme['c-font-label']}>{label.singer}</Text>}
    </View>
  )
}

const LOCAL_LIST_ID = 'local_music_library'

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const playMusic = usePlayMusicInfo()
  const active = useNavActiveId() === 'nav_local_music'
  const query = useHomeQuery('local')
  const { tracks, selectedFolders, downloadFolders, failedPaths, scanning, refresh } = useLocalLibrary()
  const visibleTracks = useMemo(() => {
    const text = query.trim().toLocaleLowerCase()
    return text ? tracks.filter(track => (track.name + ' ' + track.singer).toLocaleLowerCase().includes(text)) : tracks
  }, [query, tracks])
  const [manageFolders, setManageFolders] = useState(false)
  const choosingFolder = useRef(false)
  const startingPlayback = useRef(false)
  const defaultDownloadFolder = downloadFolders[0]
  const actionBackground = { backgroundColor: theme['c-primary-light-200-alpha-700'] }
  const actionColor = theme['c-primary-font']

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
          <PositionedList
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
      {!!failedPaths.length && <Text style={styles.action} size={12}>{t('local_music_folder_errors', { count: failedPaths.length })}</Text>}
      <PositionedList
        data={visibleTracks}
        keyExtractor={track => track.id}
        ListEmptyComponent={<Text style={styles.action}>{t(scanning ? 'local_music_scanning' : query.trim() ? 'local_music_no_matches' : 'local_music_empty')}</Text>}
        renderItem={({ item, index }) => (
          <Button style={[styles.track, { borderBottomColor: theme['c-border-background'] }]} onPress={() => { void play(index) }}>
            <TrackArtwork track={item} size={40} />
            <LocalTrackText track={item} active={playMusic.musicInfo?.id === item.id} />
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
  folder: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12 },
  action: { paddingHorizontal: 12, paddingVertical: 9 },
  highlight: { borderRadius: 5 },
  addFolder: { marginHorizontal: 12, marginBottom: 6 },
  track: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth },
  trackTitle: { marginLeft: 10 },
  name: { flex: 1, marginRight: 10 },
})
