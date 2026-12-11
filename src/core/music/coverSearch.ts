import { Image } from 'react-native'
import musicSdk from '@/utils/musicSdk'
import { toNewMusicInfo, toOldMusicInfo } from '@/utils'
import { getLocalTrackCandidates, matchArtistAlias, normalizeTrackLabel } from '@/utils/localTrackLabel'
import { artworkHeaders } from '@/utils/artworkHeaders'
import { resolveLocalTrackLabel } from './localTrackLabels'
import type { SearchResult } from '@/store/search/music/action'

const coverSources = ['kg', 'wy', 'tx', 'kw', 'mg'] as const
const versionSuffix = /\s*\(([^()]*)\)\s*$/
const versionLabel = /^(?:live\b|现场|演唱会|伴奏|翻唱|原唱|原版|新版|加长版|完整版|纯音乐|加速版|慢速版|戏腔版|全?女(?:生|声)?版|全?男(?:生|声)?版|合唱版|独唱版|cover\b|dj|remaster(?:ed)?|重制)/i
const originalLabel = /[（(][^）)]*原唱[^）)]*[）)]|原唱版/

const coverTitle = (text: string) => {
  const full = text.normalize('NFKC').trim()
  let base = full
  const versions: string[] = []
  while (true) {
    const suffix = versionSuffix.exec(base)
    if (!suffix?.index || !versionLabel.test(suffix[1].trim())) break
    versions.unshift(normalizeTrackLabel(suffix[1]).replace(/([男女])[生声]版/g, '$1版'))
    base = base.slice(0, suffix.index).trimEnd()
  }
  return { full, base, version: versions.join(' '), key: normalizeTrackLabel(base) }
}
const artistKeys = (text: string) => text.split(/[、,，&＆;；/|]+/).map(normalizeTrackLabel).filter(Boolean)
const seconds = (time: unknown) => {
  if (typeof time !== 'string') return 0
  const value = time.split(':').reduce((total, part) => total * 60 + Number(part), 0)
  return Number.isFinite(value) ? value : 0
}

export const withCoverTimeout = async<T>(task: Promise<T>, timeout: number): Promise<T | undefined> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      task.catch(() => undefined),
      new Promise<undefined>(resolve => { timer = setTimeout(() => { resolve(undefined) }, timeout) }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

const matchingCovers = async(name: string, singer: string, lookupSinger: string, interval?: string | null, fullTitle = false) => {
  const title = coverTitle(name)
  if (!title.key) return []
  const artists = artistKeys(singer ?? '')
  const keyword = [fullTitle ? title.full : title.base, lookupSinger].filter(Boolean).join(' ')
  const lists = await Promise.all(coverSources.map(async source => withCoverTimeout(
    Promise.resolve().then(async() => musicSdk[source].musicSearch.search(keyword, 1, 24) as Promise<SearchResult>),
    5000,
  )))
  const targetTime = seconds(interval)
  return lists.flatMap(result => (result?.list ?? []).map(item => toNewMusicInfo(item) as LX.Music.MusicInfoOnline))
    .filter(item => item.name && coverTitle(item.name).key === title.key)
    .map(item => ({
      item,
      sameVersion: coverTitle(item.name).version === title.version,
      sameArtist: artists.some(artist => artistKeys(item.singer ?? '').some(candidate =>
        artist === candidate || matchArtistAlias(artist, candidate),
      )),
      original: originalLabel.test(item.name) || originalLabel.test(item.meta.albumName ?? ''),
      distance: targetTime && item.interval ? Math.abs(seconds(item.interval) - targetTime) : 999,
    }))
    .sort((a, b) => Number(b.sameVersion) - Number(a.sameVersion) || a.distance - b.distance)
}

const knownLocalOriginals = [
  // The local cover credit and the original Sword of Coming credits refer to the same work.
  { title: '知我', coverArtist: '熙兮兮兮', originalArtists: ['国风堂', '哦漏'] },
]

const findOriginal = (labels: Array<{ name: string, singer: string }>) => knownLocalOriginals.find(work =>
  labels.some(label => coverTitle(label.name).key === work.title && normalizeTrackLabel(label.singer) === work.coverArtist),
)

const findOriginalCandidates = async(work: typeof knownLocalOriginals[number], interval: string | null) => {
  const artists = work.originalArtists.join(' ')
  const results = await matchingCovers(work.title, artists, artists, interval)
  return results.filter(({ item }) => {
    const credits = artistKeys(item.singer ?? '')
    return credits.includes(work.originalArtists[work.originalArtists.length - 1]) &&
      credits.every(artist => work.originalArtists.includes(artist))
  })
}

export const findLocalLyricCandidates = async(track: LX.Music.MusicInfoLocal) => {
  const label = await resolveLocalTrackLabel(track)
  const labels = label.singer ? [label] : getLocalTrackCandidates(track)
  const groups = await Promise.all(labels.map(async candidate =>
    matchingCovers(candidate.name, candidate.singer, candidate.singer, track.interval),
  ))
  const own = groups.flat().filter(item => item.sameArtist && item.distance <= 3)
  if (own.length) return own
  const original = findOriginal(labels)
  if (!original) return []
  return (await findOriginalCandidates(original, track.interval)).filter(item => item.distance <= 3)
    .map(item => ({ ...item, sameVersion: false }))
}

const validateImage = async(url: string) => await withCoverTimeout(new Promise<string>(resolve => {
  Image.getSizeWithHeaders(url, artworkHeaders, (width, height) => { resolve(width > 0 && height > 0 ? url : '') }, () => { resolve('') })
}), 3000) ?? ''

export const validateCover = async(url: string | null | undefined, rejected?: string) =>
  url && url !== rejected && /^https?:\/\//i.test(url) ? validateImage(url) : ''

export const validateLocalCover = async(url: string | null | undefined, rejected?: string) =>
  url && url !== rejected && /^(?:file|content):\/\//i.test(url) ? validateImage(url) : validateCover(url, rejected)

export const getTrackCoverFromSource = async(track: LX.Music.MusicInfoOnline, rejected?: string) => {
  const direct = await validateCover(track.meta.picUrl, rejected)
  if (direct) return direct
  const url = await withCoverTimeout(Promise.resolve().then(async() =>
    musicSdk[track.source].getPic(toOldMusicInfo(track)) as Promise<string>), 3500)
  return url === track.meta.picUrl ? '' : validateCover(url, rejected)
}

const resolveCover = async(tracks: LX.Music.MusicInfoOnline[], rejected: string | undefined, tried: Set<string>) => {
  const bySource = new Map<LX.OnlineSource, LX.Music.MusicInfoOnline[]>()
  for (const track of tracks) {
    const group = bySource.get(track.source) ?? []
    if (group.length === 3 || tried.has(`${track.source}:${track.id}`) || group.some(item => item.id === track.id)) continue
    group.push(track)
    bySource.set(track.source, group)
  }
  const groups = [...bySource.values()]
  for (let index = 0; index < 3; index++) {
    const candidates = groups.map(group => group[index]).filter(Boolean)
    if (!candidates.length) break
    const covers = await Promise.all(candidates.map(async track => {
      tried.add(`${track.source}:${track.id}`)
      return getTrackCoverFromSource(track, rejected)
    }))
    const cover = covers.find(Boolean)
    if (cover) return cover
  }
  return ''
}

export const searchTrackCover = async(track: LX.Music.MusicInfo, rejected?: string): Promise<string> => {
  const { name, singer } = track.source === 'local' ? await resolveLocalTrackLabel(track) : track
  const tried = new Set<string>(track.source === 'local' ? [] : [`${track.source}:${track.id}`])
  const labels = singer ? [{ name, singer }] : track.source === 'local' ? getLocalTrackCandidates(track) : []
  for (const label of labels) {
    if (coverTitle(label.name).version) {
      const exact = await matchingCovers(label.name, label.singer, label.singer, track.interval, true)
      const cover = await resolveCover(exact.filter(match => match.sameArtist && match.sameVersion).map(match => match.item), rejected, tried)
      if (cover) return cover
    }
    const matches = await matchingCovers(label.name, label.singer, label.singer, track.interval)
    const cover = await resolveCover(matches.filter(match => match.sameArtist).map(match => match.item), rejected, tried)
    if (cover) return cover
  }
  if (track.source === 'local') {
    const original = findOriginal(labels)
    if (!original) return ''
    const matches = await findOriginalCandidates(original, track.interval)
    return resolveCover(matches.map(match => match.item), rejected, tried)
  }
  const fallbacks = labels.length ? labels : [{ name, singer }]
  for (const label of fallbacks) {
    const matches = await matchingCovers(label.name, label.singer, '', track.interval)
    const versioned = !!coverTitle(label.name).version
    const cover = await resolveCover(matches.filter(match => match.sameArtist).map(match => match.item), rejected, tried) ||
      await resolveCover(matches.filter(match => match.sameVersion && versioned).map(match => match.item), rejected, tried) ||
      await resolveCover(matches.filter(match => !match.sameArtist && match.original).map(match => match.item), rejected, tried) ||
      await resolveCover(matches.map(match => match.item), rejected, tried)
    if (cover) return cover
  }
  return ''
}
