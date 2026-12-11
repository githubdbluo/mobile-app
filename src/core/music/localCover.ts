import { getStoredCover, rememberCover } from './coverCache'
import { readPic } from '@/utils/localMediaMetadata'
import { searchTrackCover, validateLocalCover, withCoverTimeout } from './coverSearch'

const listeners = new Map<string, Set<(url: string) => void>>()
const pending = new Map<string, Promise<string>>()

export const getStoredLocalCover = getStoredCover

export const isLocalArtwork = (url?: string | null) => !!url && /^(?:file:|content:|\/)/i.test(url)

const publish = (id: string, url: string) => {
  for (const listener of listeners.get(id) ?? []) listener(url)
}

export const observeLocalCover = (id: string, listener: (url: string) => void) => {
  let group = listeners.get(id)
  if (!group) {
    group = new Set()
    listeners.set(id, group)
  }
  group.add(listener)
  return () => {
    group.delete(listener)
    if (!group.size) listeners.delete(id)
  }
}

export const shareLocalCover = (id: string, url: string) => {
  publish(id, url)
  void rememberCover(id, url)
}

export const resolveLocalCover = async(track: LX.Music.MusicInfoLocal, rejected?: string, skipFilePic = false) => {
  const id = track.meta.filePath
  const lookupKey = JSON.stringify([id, rejected, skipFilePic])
  let task = pending.get(lookupKey)
  if (!task) {
    task = (async() => {
      const saved = await getStoredCover(id)
      if (!skipFilePic) {
        const cached = await validateLocalCover(saved, rejected)
        if (cached) return cached
        const fresh = !!rejected && /^(?:file:|content:|\/)/i.test(rejected)
        const embedded = await withCoverTimeout(readPic(id, fresh), 3500)
        const cover = await validateLocalCover(embedded, rejected)
        if (cover) {
          await rememberCover(id, cover)
          return cover
        }
      }
      const url = await searchTrackCover(track, rejected)
      if (url) await rememberCover(id, url)
      return url
    })().then(url => {
      if (url) publish(id, url)
      return url
    }).finally(() => { pending.delete(lookupKey) })
    pending.set(lookupKey, task)
  }
  return task
}
