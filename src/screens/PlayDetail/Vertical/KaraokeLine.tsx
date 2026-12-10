import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import Text from '@/components/common/Text'
import { useIsPlay, useProgress } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'

const SYNC_THRESHOLD_MS = 230

export default ({ text, start, end, size = 22, wrap = false }: { text: string, start: number, end: number, size?: number, wrap?: boolean }) => {
  const { nowPlayTime } = useProgress()
  const playing = useIsPlay()
  const rate = useSettingValue('player.playbackRate')
  const glyphs = useMemo(() => Array.from(text), [text])
  const window = Math.max(1, end - start)
  // Finish slightly before the line-change callback to allow for timer and paint latency.
  const duration = Math.max(1, window - Math.min(120, window * 0.12))
  const [lit, setLit] = useState(0)
  const clock = useRef({ position: nowPlayTime * 1000, at: performance.now(), playing, rate })

  useEffect(() => {
    const now = performance.now()
    const position = nowPlayTime * 1000
    const previous = clock.current
    const expected = previous.position + (previous.playing ? (now - previous.at) * previous.rate : 0)
    if (previous.playing !== playing || previous.rate !== rate || Math.abs(expected - position) >= SYNC_THRESHOLD_MS) {
      clock.current = { position, at: now, playing, rate }
    }
  }, [nowPlayTime, playing, rate])

  useEffect(() => {
    if (!glyphs.length) return
    let timer: ReturnType<typeof setTimeout>
    const step = () => {
      const anchor = clock.current
      const position = anchor.position + (anchor.playing ? (performance.now() - anchor.at) * anchor.rate : 0)
      const elapsed = position - start
      const count = Math.min(glyphs.length, Math.max(0, Math.floor(elapsed * glyphs.length / duration)))
      setLit(count)
      if (!playing || count === glyphs.length) return
      const nextBoundary = (count + 1) * duration / glyphs.length
      timer = setTimeout(step, Math.max(16, Math.ceil((nextBoundary - elapsed) / rate)))
    }
    step()
    return () => { clearTimeout(timer) }
  }, [duration, glyphs, nowPlayTime, playing, rate, start])

  return (
    <Text size={size} color="#FFFFFF" style={styles.text} numberOfLines={wrap ? undefined : 1}>
      <Text size={size} color="#A9F2C8" style={styles.text}>{glyphs.slice(0, lit).join('')}</Text>
      {glyphs.slice(lit).join('')}
    </Text>
  )
}

const styles = StyleSheet.create({ text: { fontWeight: '700', textAlign: 'center' } })
