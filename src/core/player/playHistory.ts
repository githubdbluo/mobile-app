import type { Dispatch, SetStateAction } from 'react'
import { getData, saveData } from '@/plugins/storage'
import { dateFormat } from '@/utils/common'
import { logger } from '@/utils/logger'

export interface HistoryEntry {
  music: LX.Music.MusicInfo
  playedAt: number
}

const STORAGE_KEY = 'play_history_v1'
const MAX_ENTRIES = 500
const listeners = new Set<Dispatch<SetStateAction<HistoryEntry[]>>>()
const entryKey = ({ music, playedAt }: HistoryEntry) => dateFormat(playedAt, 'Y-M-D') + ':' + music.source + ':' + music.id
const uniqueEntries = (history: HistoryEntry[]) => {
  const seen = new Set<string>()
  return history.filter(entry => {
    const key = entryKey(entry)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).slice(0, MAX_ENTRIES)
}
const persist = async(history: HistoryEntry[]) => {
  await saveData(STORAGE_KEY, history).catch(error => { logger.warn('PlayHistory', String(error)) })
}
let entries = getData<HistoryEntry[]>(STORAGE_KEY).then(async saved => {
  const history = uniqueEntries(saved ?? [])
  if (saved && history.length !== saved.length) await persist(history)
  return history
}).catch(() => [])

export const observePlayHistory = (listener: Dispatch<SetStateAction<HistoryEntry[]>>) => {
  listeners.add(listener)
  void entries.then(history => { if (listeners.has(listener)) listener(history) })
  return () => { listeners.delete(listener) }
}

export const recordPlayHistory = (music: LX.Music.MusicInfo) => {
  const entry = { music, playedAt: Date.now() }
  entries = entries.then(async history => {
    if (history.length && entryKey(history[0]) === entryKey(entry)) return history
    const next = uniqueEntries([entry, ...history])
    await persist(next)
    for (const listener of listeners) listener(next)
    return next
  })
}
