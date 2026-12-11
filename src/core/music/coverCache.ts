import { Image } from 'react-native'
import { getData, saveData } from '@/plugins/storage'

const KEY = 'local_track_cover_v2'
const LIMIT = 1200
const library = Promise.all([
  getData<Array<[string, string]>>('local_track_cover_v1'),
  getData<Array<[string, string]>>(KEY),
]).then(([legacy, current]) => new Map([
  ...(legacy ?? []).filter(([id, url]) => id.startsWith('online:') || /^(?:file|content):/i.test(url)),
  ...(current ?? []),
])).catch(() => new Map<string, string>())
let write = Promise.resolve()
let saveTimer: ReturnType<typeof setTimeout> | undefined

export const getStoredCover = async(id: string) => (await library).get(id)


export const rememberCover = async(id: string, url: string) => {
  if (!/^(?:https?|file|content):\/\//i.test(url)) return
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
  if (/^https?:\/\//i.test(url)) void Image.prefetch(url).catch(() => false)
}
