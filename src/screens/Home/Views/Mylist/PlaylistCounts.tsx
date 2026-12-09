import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import Text from '@/components/common/Text'
import { getListMusics } from '@/core/list'
import { useI18n } from '@/lang'
import { useDownloadList } from '@/store/download/hook'
import { useTheme } from '@/store/theme/hook'
import { existsFile } from '@/utils/fs'

const DownloadedIds = createContext<ReadonlySet<string>>(new Set())

export const PlaylistCountsProvider = ({ children }: { children: ReactNode }) => {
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

  return <DownloadedIds.Provider value={ids}>{children}</DownloadedIds.Provider>
}

export default ({ listId }: { listId: string }) => {
  const t = useI18n()
  const theme = useTheme()
  const downloaded = useContext(DownloadedIds)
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

  if (tracks?.id !== listId) return null
  return (
    <Text numberOfLines={1} size={11} color={theme['c-font-label']}>
      {t('playlist_counts', { total: tracks.music.length, downloaded: tracks.music.filter(track => downloaded.has(track.id)).length })}
    </Text>
  )
}
