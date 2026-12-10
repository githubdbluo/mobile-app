import { Image } from 'react-native'
import { getData, saveData } from '@/plugins/storage'
import { readPic } from '@/utils/localMediaMetadata'
import { searchTrackCover, validateCover } from './coverSearch'
import { getOnlineOtherSourcePicByLocal } from './utils'

const KEY = 'local_track_cover_v1'
const LIMIT = 600
const listeners = new Map<string, Set<(url: string) => void>>()
const pending = new Map<string, Promise<string>>()
const library = getData<Array<[string, string]>>(KEY).then(entries => new Map(entries ?? [])).catch(() => new Map<string, string>())
let write = Promise.resolve()
let saveTimer: ReturnType<typeof setTimeout> | undefined

export const getStoredLocalCover = async(id: string) => (await library).get(id)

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

const remember = async(id: string, url: string) => {
  if (!/^https?:\/\//i.test(url)) return
  const covers = await library
  if (covers.get(id) === url) return
  covers.delete(id)
  covers.set(id, url)
  if (covers.size > LIMIT) covers.delete(covers.keys().next().value!)
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    write = write.then(async() => { await saveData(KEY, [...covers]).catch(() => {}) })
  }, 180)
  // React Native's image pipeline maintains a bounded disk cache independently of this index.
  void Image.prefetch(url).catch(() => false)
}

export const shareLocalCover = (id: string, url: string) => {
  publish(id, url)
  void remember(id, url)
}

export const resolveLocalCover = async(track: LX.Music.MusicInfoLocal, rejected?: string, skipFilePic = false) => {
  const id = track.meta.filePath
  const lookupKey = JSON.stringify([id, rejected, skipFilePic])
  let task = pending.get(lookupKey)
  if (!task) {
    task = (async() => {
      const saved = (await library).get(id)
      if (!skipFilePic) {
        if (saved && saved !== rejected) return saved
        const embedded = await readPic(id).catch(() => '')
        if (embedded && embedded !== rejected) return embedded
      }
      const custom = getOnlineOtherSourcePicByLocal(track).then(result => result.url).catch(() => '')
      let timer: ReturnType<typeof setTimeout> | undefined
      const alternate = await Promise.race([custom, new Promise<string>(resolve => { timer = setTimeout(() => { resolve('') }, 1600) })])
      if (timer) clearTimeout(timer)
      const url = await validateCover(alternate, rejected) || await searchTrackCover(track, rejected)
      if (url) await remember(id, url)
      return url
    })().then(url => {
      if (url) publish(id, url)
      return url
    }).finally(() => { pending.delete(lookupKey) })
    pending.set(lookupKey, task)
  }
  return task
}
