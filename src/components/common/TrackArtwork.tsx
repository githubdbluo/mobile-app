import { memo, useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import Image from '@/components/common/Image'
import { getPicUrl as getOnlinePic } from '@/core/music/online'
import { getStoredLocalCover, observeLocalCover, resolveLocalCover } from '@/core/music/localCover'
import { searchTrackCover } from '@/core/music/coverSearch'
import { readPic } from '@/utils/localMediaMetadata'

const covers = new Map<string, { pending: Promise<string>, retryAt: number }>()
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
  const [rejected, setRejected] = useState<{ key: string, url: string }>()
  const localPath = file ?? (track?.source === 'local' ? track.meta.filePath : undefined)
  const key = localPath ?? track?.id ?? ''
  useEffect(() => {
    if (!key) return
    if (original != null && !failed) return
    let active = true
    const ignore = rejected?.key === key ? rejected.url : undefined
    const display = (url?: string) => {
      if (active && url && url !== ignore && url !== failedUrl) setFallback({ key, url })
    }
    const stopListening = track?.source === 'local' ? observeLocalCover(key, display) : undefined
    if (stopListening) void getStoredLocalCover(key).then(display)
    const lookupKey = key + (ignore ? ':retry:' + ignore : '')
    let entry = covers.get(lookupKey)
    if (!entry || entry.retryAt <= Date.now()) {
      const pending = schedule(async() => {
        if (track?.source === 'local') return resolveLocalCover(track, ignore ?? failedUrl)
        if (localPath && !ignore) {
          const embedded = await readPic(localPath).catch(() => '')
          if (embedded) return embedded
        }
        if (!track) return ''
        if (!ignore) {
          const online = await getOnlinePic({ musicInfo: track, isRefresh: failed, allowToggleSource: false }).catch(() => '')
          if (online && online !== failedUrl) return online
        }
        return searchTrackCover(track, ignore ?? failedUrl)
      })
      const created = { pending, retryAt: Infinity }
      if (covers.size >= 240) covers.delete(covers.keys().next().value!)
      covers.set(lookupKey, created)
      void pending.then(pic => { if (!pic) created.retryAt = Date.now() + 120_000 })
      entry = created
    }
    void entry.pending.then(display)
    return () => { active = false; stopListening?.() }
  }, [key, localPath, original, failed, failedUrl, rejected, track])

  return <Image url={original && !failed ? original : fallback?.key === key ? fallback.url : undefined}
    style={[styles.cover, { width: size, height: size }]} onError={value => {
      if (value === original) setFailedUrl(original)
      else if (typeof value === 'string' && rejected?.key !== key) setRejected({ key, url: value })
    }} />
})

const styles = StyleSheet.create({ cover: { borderRadius: 8 } })
