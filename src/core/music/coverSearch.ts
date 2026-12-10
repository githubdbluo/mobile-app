import { Image } from 'react-native'
import musicSdk, { searchMusic } from '@/utils/musicSdk'
import { toNewMusicInfo, toOldMusicInfo } from '@/utils'
import { getLocalTrackLabel, normalizeTrackLabel } from '@/utils/localTrackLabel'
import type { SearchResult } from '@/store/search/music/action'

const version = /\s*[（(](live|现场|伴奏|remaster(?:ed)?|重制)[^）)]*[）)]\s*$/i
const titleKey = (text: string) => normalizeTrackLabel(text.replace(version, ''))
const artistKeys = (text: string) => text.split(/[、,，&＆;；/|]+/).map(normalizeTrackLabel).filter(Boolean)
const seconds = (time?: string | null) => time?.split(':').reduce((total, part) => total * 60 + Number(part), 0) ?? 0

const matchingCovers = async(name: string, singer: string, lookupSinger: string, interval?: string | null) => {
  const title = titleKey(name)
  if (!title) return []
  const artists = artistKeys(singer)
  const result = await searchMusic({ name, singer: lookupSinger, source: 'local', limit: 15 }) as SearchResult[]
  const targetTime = seconds(interval)
  return result.flatMap(source => source.list.map(item => toNewMusicInfo(item) as LX.Music.MusicInfoOnline))
    .filter(item => titleKey(item.name) === title)
    .map(item => ({
      item,
      sameArtist: artists.some(artist => artistKeys(item.singer).includes(artist)),
      distance: targetTime && item.interval ? Math.abs(seconds(item.interval) - targetTime) : 999,
    }))
    .sort((a, b) => Number(b.sameArtist) - Number(a.sameArtist) || a.distance - b.distance)
}

const withCoverTimeout = async(task: Promise<string>) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      task.catch(() => ''),
      new Promise<string>(resolve => { timer = setTimeout(() => { resolve('') }, 2600) }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export const validateCover = async(url: string | null | undefined, rejected?: string) => {
  if (!url || url === rejected || !/^https?:\/\//i.test(url)) return ''
  return withCoverTimeout(new Promise<string>(resolve => {
    Image.getSize(url, (width, height) => { resolve(width > 0 && height > 0 ? url : '') }, () => { resolve('') })
  }))
}

const resolveCover = async(tracks: LX.Music.MusicInfoOnline[], rejected?: string) => {
  const bySource = new Map<LX.OnlineSource, LX.Music.MusicInfoOnline[]>()
  for (const track of tracks) {
    const group = bySource.get(track.source) ?? []
    if (group.length === 2 || group.some(item => item.id === track.id)) continue
    group.push(track)
    bySource.set(track.source, group)
  }
  const groups = [...bySource.values()]
  for (let index = 0; index < 2; index++) {
    const candidates = groups.map(group => group[index]).filter(Boolean)
    const covers = await Promise.all(candidates.map(async track => {
      const direct = await validateCover(track.meta.picUrl, rejected)
      if (direct) return direct
      const url = await withCoverTimeout(Promise.resolve().then(async() => musicSdk[track.source].getPic(toOldMusicInfo(track)) as Promise<string>))
      return url === track.meta.picUrl ? '' : validateCover(url, rejected)
    }))
    const cover = covers.find(Boolean)
    if (cover) return cover
  }
  return ''
}

export const searchTrackCover = async(track: LX.Music.MusicInfo, rejected?: string): Promise<string> => {
  const { name, singer } = track.source === 'local' ? getLocalTrackLabel(track.name, track.singer) : track
  if (singer) {
    const matches = await matchingCovers(name, singer, singer, track.interval)
    const cover = await resolveCover(matches.filter(match => match.sameArtist).map(match => match.item), rejected)
    if (cover) return cover
  }
  const matches = await matchingCovers(name, singer, '', track.interval)
  return resolveCover(matches.map(match => match.item), rejected)
}
