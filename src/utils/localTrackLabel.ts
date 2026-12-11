export const normalizeTrackLabel = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu, '')

const artistGroup = /(?:合唱团|乐团|乐队|组合|合唱队|orchestra|choir|band)$|[&＆]/

export const getLocalTrackLabel = (title: string, singer = '') => {
  const name = title?.trim() ?? ''
  const artist = singer?.trim().replace(/^(未知歌手|未知艺术家|unknown artist|<unknown>)$/i, '') ?? ''
  const spaced = name.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  const pair = spaced ?? name.match(/^([^-–—]+)[-–—]([^-–—]+)$/)
  if (!pair) return { name, singer: artist }
  const first = pair[1].trim()
  const last = pair[2].trim()
  if (!first || !last) return { name, singer: artist }
  if (artist) {
    const key = normalizeTrackLabel(artist)
    if (normalizeTrackLabel(first) === key) return { name: last, singer: artist }
    if (normalizeTrackLabel(last) === key) return { name: first, singer: artist }
    return { name, singer: artist }
  }
  if (artistGroup.test(first) && !artistGroup.test(last)) return { name: last, singer: first }
  if (artistGroup.test(last) || spaced) return { name: first, singer: last }
  return { name, singer: '' }
}

// Only consider both orders when the filename actually agrees with the available tags.
export const getLocalTrackCandidates = (track: LX.Music.MusicInfoLocal) => {
  let file = track.meta.filePath.split('/').pop() ?? ''
  try { file = decodeURIComponent(file).split(/[/:]/).pop() ?? file } catch {}
  const parts = file.replace(/\.[^.]+$/, '').split(/[-–—]/).map(part => part.trim())
  if (parts.length < 2 || parts.length > 6 || parts.some(part => !part)) return []
  const first = parts[0]
  const last = parts[parts.length - 1]
  const candidates = [
    { name: parts.slice(0, -1).join('-'), singer: last },
    { name: parts.slice(1).join('-'), singer: first },
  ]
  const { name, singer } = getLocalTrackLabel(track.name, track.singer)
  const key = normalizeTrackLabel
  if (!singer && key(name) === key(parts.join(''))) return candidates
  if (candidates.some(item => key(item.name) === key(name) && key(item.singer) === key(singer))) return candidates
  return []
}

export const matchArtistAlias = (a: string, b: string) => {
  const shorter = a.length < b.length ? a : b
  const longer = shorter === a ? b : a
  return shorter.length >= 3 && /(?:乐团|乐队|合唱团|组合)$/.test(shorter) &&
    longer.length > shorter.length && longer.startsWith(shorter)
}
