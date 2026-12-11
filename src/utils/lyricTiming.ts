// LX lyrics use <start,duration> before each timed segment, relative to the line.
export const getTimedGlyphs = (text: string, timedText: string): number[] | undefined => {
  const parts = timedText.split(/<(-?\d+),(\d+)>/)
  if (parts.length < 4 || parts[0].trim()) return
  let combined = parts[0]
  const times = Array.from(parts[0], () => 0)
  let last = 0
  for (let index = 1; index < parts.length; index += 3) {
    const start = Number(parts[index])
    const duration = Number(parts[index + 1])
    const segment = parts[index + 2]
    combined += segment
    const glyphs = Array.from(segment)
    for (let glyph = 0; glyph < glyphs.length; glyph++) {
      const end = start + duration * (glyph + 1) / glyphs.length
      last = Math.max(last, end)
      times.push(last)
    }
  }
  if (combined.trim() !== text || last <= 0) return
  const leading = Array.from(combined.trimStart()).length
  const length = Array.from(text).length
  const skipped = times.length - leading
  return times.slice(skipped, skipped + length)
}
