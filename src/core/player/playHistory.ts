import type { Dispatch, SetStateAction } from 'react'
import { getData, saveData } from '@/plugins/storage'
import { logger } from '@/utils/logger'

export interface HistoryEntry {
  music: LX.Music.MusicInfo
  playedAt: number
}

const STORAGE_KEY = 'play_history_v1'
const MAX_ENTRIES = 500
const listeners = new Set<Dispatch<SetStateAction<HistoryEntry[]>>>()
let entries = getData<HistoryEntry[]>(STORAGE_KEY).then(saved => saved ?? []).catch(() => [])

export const observePlayHistory = (listener: Dispatch<SetStateAction<HistoryEntry[]>>) => {
  listeners.add(listener)
  void entries.then(history => { if (listeners.has(listener)) listener(history) })
  return () => { listeners.delete(listener) }
}

export const recordPlayHistory = (music: LX.Music.MusicInfo) => {
  const entry = { music, playedAt: Date.now() }
  entries = entries.then(async history => {
    const next = [entry, ...history].slice(0, MAX_ENTRIES)
    await saveData(STORAGE_KEY, next).catch(error => { logger.warn('PlayHistory', String(error)) })
    for (const listener of listeners) listener(next)
    return next
  })
}
