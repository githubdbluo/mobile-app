import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import Text from '@/components/common/Text'
import { getListMusics } from '@/core/list'
import { useI18n } from '@/lang'
import { useDownloadList } from '@/store/download/hook'
import { useTheme } from '@/store/theme/hook'
import { existsFile } from '@/utils/fs'
import { useNavActiveId } from '@/store/common/hook'
import { localPathKey, useLocalLibrary } from '../LocalMusic/useLocalLibrary'

const normalize = (text: string) => text.normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\s]+/gu, '')
const singers = (text: string) => text.split(/[、/;；&＆,，]+/).map(normalize).filter(Boolean)
const nameAndSinger = (name: string, singer: string) => {
  if (singer) return { title: normalize(name), artists: singers(singer) }
  const parts = name.split(/\s+[-–—]\s+/)
  return { title: normalize(parts[0]), artists: singers(parts.slice(1).join('、')) }
}

const indexLocal = (tracks: LX.Music.MusicInfoLocal[]) => {
  const paths = new Set<string>()
  const byName = new Map<string, Set<string>>()
  for (const track of tracks) {
    paths.add(localPathKey(track.meta.filePath))
    const { title, artists } = nameAndSinger(track.name, track.singer)
    if (!title) continue
    for (const artist of artists) {
      if (!byName.has(title)) byName.set(title, new Set())
      byName.get(title)?.add(artist)
    }
    if (artists.length) {
      const parts = track.name.split(/\s+[-–—]\s+/)
      if (parts.length === 2) {
        const swappedTitle = normalize(parts[1])
        if (!byName.has(swappedTitle)) byName.set(swappedTitle, new Set())
        byName.get(swappedTitle)?.add(normalize(parts[0]))
      }
    }
  }
  return { paths, byName }
}

const LocalIndex = createContext(indexLocal([]))

const DownloadedIds = createContext<ReadonlySet<string>>(new Set())

export const PlaylistCountsProvider = ({ children }: { children: ReactNode }) => {
  const visible = useNavActiveId() === 'nav_love'
  const library = useLocalLibrary(visible)
  const local = useMemo(() => indexLocal(library.tracks), [library.tracks])
  const downloads = useDownloadList()
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set())
  const completedFiles = JSON.stringify(downloads.flatMap(task => task.isComplate && task.metadata.filePath
    ? [[task.metadata.musicInfo.id, task.metadata.filePath]]
    : []))

  useEffect(() => {
    let active = true
    const files = JSON.parse(completedFiles) as Array<[string, string]>
    void Promise.all(files.map(async([id, path]) => await existsFile(path).catch(() => false) ? id : null))
      .then(results => {
        if (active) setIds(new Set(results.filter(id => id !== null)))
      })
    return () => { active = false }
  }, [completedFiles])

  return <DownloadedIds.Provider value={ids}><LocalIndex.Provider value={local}>{children}</LocalIndex.Provider></DownloadedIds.Provider>
}

export default ({ listId }: { listId: string }) => {
  const t = useI18n()
  const theme = useTheme()
  const downloaded = useContext(DownloadedIds)
  const local = useContext(LocalIndex)
  const [existingPaths, setExistingPaths] = useState<ReadonlySet<string>>(new Set())
  const [tracks, setTracks] = useState<{ id: string, music: LX.Music.MusicInfo[] }>()
  useEffect(() => {
    let request = 0
    const load = () => {
      const current = ++request
      void getListMusics(listId).then(music => {
        if (current === request) setTracks({ id: listId, music: [...music] })
      }).catch(() => {})
    }
    const onChange = (ids: string[]) => { if (ids.includes(listId)) load() }
    load()
    global.app_event.on('myListMusicUpdate', onChange)
    return () => {
      request++
      global.app_event.off('myListMusicUpdate', onChange)
    }
  }, [listId])

  useEffect(() => {
    let active = true
    const files = tracks?.music.flatMap(track => track.source === 'local' && !local.paths.has(localPathKey(track.meta.filePath))
      ? [track.meta.filePath]
      : []) ?? []
    void Promise.all(files.map(async(path) => await existsFile(path).catch(() => false) ? path : null))
      .then(paths => { if (active) setExistingPaths(new Set(paths.filter(path => path !== null))) })
    return () => { active = false }
  }, [tracks, local.paths])

  if (tracks?.id !== listId) return null
  const downloadedCount = tracks.music.filter(track => {
    if (track.source === 'local') return existingPaths.has(track.meta.filePath) || local.paths.has(localPathKey(track.meta.filePath))
    if (downloaded.has(track.id)) return true
    const { title, artists } = nameAndSinger(track.name, track.singer)
    return artists.some(artist => local.byName.get(title)?.has(artist))
  }).length
  return (
    <Text numberOfLines={1} size={11} color={theme['c-font-label']}>
      {t('playlist_counts', { total: tracks.music.length, downloaded: downloadedCount })}
    </Text>
  )
}
