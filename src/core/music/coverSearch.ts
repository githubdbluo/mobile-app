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
  const result = await searchMusic({ name, singer: lookupSinger, source: 'local', limit: 9 }) as SearchResult[]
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

const resolveCover = async(tracks: LX.Music.MusicInfoOnline[], rejected?: string) => {
  const direct = tracks.map(track => track.meta.picUrl).find(url => url && url !== rejected)
  if (direct) return direct
  for (const track of tracks.slice(0, 4)) {
    try {
      const url = await musicSdk[track.source].getPic(toOldMusicInfo(track)) as string
      if (url && url !== rejected) return url
    } catch {}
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
