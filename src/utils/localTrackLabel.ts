export const normalizeTrackLabel = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu, '')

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
  // The app writes “title - artist”. Imported Chinese files often use “artist-title”.
  if (spaced) return { name: first, singer: last }
  if (/\p{Script=Han}/u.test(first + last)) return { name: last, singer: first }
  return { name, singer: '' }
}
