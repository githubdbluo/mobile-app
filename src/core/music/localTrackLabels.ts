import { getData, saveData } from '@/plugins/storage'
import musicSdk from '@/utils/musicSdk'
import { getLocalTrackCandidates, getLocalTrackLabel, matchArtistAlias, normalizeTrackLabel } from '@/utils/localTrackLabel'
import { raceWithTimeout } from './timeout'

interface Label {
  name: string
  singer: string
}
const artistKey = (value: string) => value.split(/[、,，&＆;；/|]+/).map(normalizeTrackLabel).filter(Boolean).sort().join('/')
const pending = new Map<string, Promise<Label | undefined>>()
const completed = new Map<string, { label?: Label, expires: number }>()
const platforms = ['kg', 'kw'] as const

export const resolveLocalTrackLabel = async(track: LX.Music.MusicInfoLocal): Promise<Label> => {
  const fallback = getLocalTrackLabel(track.name, track.singer)
  const candidates = getLocalTrackCandidates(track)
  if (!candidates.length) return fallback
  const key = track.meta.filePath
  const cached = completed.get(key)
  if (cached && cached.expires > Date.now()) return cached.label ?? fallback
  let task = pending.get(key)
  if (!task) {
    task = (async() => {
      const cacheKey = 'local_track_label_v1:' + key
      const saved = await getData<Label>(cacheKey)
      if (saved && candidates.some(label =>
        normalizeTrackLabel(saved.name) === normalizeTrackLabel(label.name) && artistKey(saved.singer) === artistKey(label.singer),
      )) return saved

      const query = [candidates[0].name, candidates[0].singer].join(' ')
      const results = await Promise.all(platforms.map(async source => {
        try {
          return await raceWithTimeout(musicSdk[source].musicSearch.search(query, 1, 12) as Promise<{ list: Label[] }>,
            4500, { message: 'Local metadata search timed out' })
        } catch {
          return null
        }
      }))
      const songs = results.flatMap(result => result?.list ?? [])
      const reliable = songs.filter(song => typeof song.name === 'string' && typeof song.singer === 'string')
      const matches = candidates.filter(label => reliable.some(song =>
        normalizeTrackLabel(song.name) === normalizeTrackLabel(label.name) && artistKey(song.singer) === artistKey(label.singer),
      ))
      if (matches.length > 1) return
      const aliases = matches.length ? [] : candidates.filter(label => reliable.some(song =>
        normalizeTrackLabel(song.name) === normalizeTrackLabel(label.name) && matchArtistAlias(artistKey(song.singer), artistKey(label.singer)),
      ))
      const label = matches[0] ?? (aliases.length === 1 ? aliases[0] : undefined)
      if (!label) return
      void saveData(cacheKey, label).catch(() => {})
      return label
    })().catch(() => undefined).then(label => {
      completed.set(key, { label, expires: label ? Infinity : Date.now() + 120_000 })
      return label
    }).finally(() => { pending.delete(key) })
    pending.set(key, task)
  }
  return await task ?? fallback
}
