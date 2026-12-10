import { memo, useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import Image from '@/components/common/Image'
import { getPicUrl as getOnlinePic } from '@/core/music/online'
import { getPicUrl as getLocalPic } from '@/core/music/local'
import { readPic } from '@/utils/localMediaMetadata'

const covers = new Map<string, Promise<string>>()
let running = 0
const waiting: Array<() => void> = []

const schedule = async(job: () => Promise<string>): Promise<string> => new Promise(resolve => {
  const run = () => {
    running++
    void job().then(resolve).catch(() => { resolve('') }).finally(() => {
      running--
      waiting.shift()?.()
    })
  }
  if (running < 3) run()
  else waiting.push(run)
})

export default memo(({ url, file, track, size = 52 }: {
  url?: string | null
  file?: string
  track?: LX.Music.MusicInfo
  size?: number
}) => {
  const [fallback, setFallback] = useState<{ key: string, url: string }>()
  const input = url ?? track?.meta.picUrl
  const original = input === '' ? undefined : input
  const [failedUrl, setFailedUrl] = useState<string>()
  const failed = !!original && original === failedUrl
  const localPath = file ?? (track?.source === 'local' ? track.meta.filePath : undefined)
  const key = localPath ?? track?.id ?? ''
  useEffect(() => {
    if (!key) return
    if (original != null && !failed) return
    let active = true
    let load = covers.get(key)
    if (!load) {
      load = schedule(async() => {
        if (localPath) {
          const embedded = await readPic(localPath).catch(() => '')
          if (embedded) return embedded
        }
        if (!track) return ''
        if (track.source === 'local') {
          return track.singer ? getLocalPic({ musicInfo: track, isRefresh: false, skipFilePic: true }) : ''
        }
        return getOnlinePic({ musicInfo: track, isRefresh: failed, allowToggleSource: false })
      })
      if (covers.size >= 240) covers.delete(covers.keys().next().value!)
      covers.set(key, load)
    }
    void load.then(pic => { if (active) setFallback({ key, url: pic }) })
    return () => { active = false }
  }, [key, localPath, original, failed, track])

  return <Image url={original && !failed ? original : fallback?.key === key ? fallback.url : undefined}
    style={[styles.cover, { width: size, height: size }]} onError={value => {
      if (value === original) setFailedUrl(original)
    }} />
})

const styles = StyleSheet.create({ cover: { borderRadius: 8 } })
