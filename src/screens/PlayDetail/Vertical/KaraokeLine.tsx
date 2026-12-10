import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useIsPlay, useProgress } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'

const SYNC_THRESHOLD_MS = 230
const clamp = (value: number) => Math.min(1, Math.max(0, value))

export default ({ text, start, end, size = 22, wrap = false }: { text: string, start: number, end: number, size?: number, wrap?: boolean }) => {
  const { nowPlayTime } = useProgress()
  const playing = useIsPlay()
  const rate = useSettingValue('player.playbackRate')
  const [width, setWidth] = useState(0)
  const reveal = useRef(new Animated.Value(0)).current
  const clock = useRef<{ position: number, at: number, start: number, duration: number, rate: number, playing: boolean }>()
  const duration = Math.max(500, end - start)

  useEffect(() => {
    const at = performance.now()
    const position = nowPlayTime * 1000
    const previous = clock.current
    const sameLine = previous?.start === start && previous.duration === duration
    const expected = previous && previous.position + (previous.playing ? (at - previous.at) * previous.rate : 0)
    if (sameLine && previous.playing === playing && previous.rate === rate && expected != null && Math.abs(expected - position) < SYNC_THRESHOLD_MS) return

    reveal.stopAnimation()
    reveal.setValue(clamp((position - start) / duration))
    clock.current = { position, at, start, duration, rate, playing }
    if (!playing || position >= start + duration) return

    Animated.timing(reveal, {
      toValue: 1,
      duration: Math.min(duration, start + duration - position) / rate,
      delay: Math.max(0, start - position) / rate,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    }).start()
  }, [duration, nowPlayTime, playing, rate, reveal, start])

  useEffect(() => () => { reveal.stopAnimation(); clock.current = undefined }, [reveal])

  const [maskX, textX] = useMemo(() => [
    reveal.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }),
    reveal.interpolate({ inputRange: [0, 1], outputRange: [width, 0] }),
  ], [reveal, width])

  return (
    <View style={styles.row}>
      <View style={styles.bounds} onLayout={event => { setWidth(event.nativeEvent.layout.width) }}>
        <Text size={size} numberOfLines={wrap ? undefined : 1} style={styles.text} color="#FFFFFF">{text}</Text>
        {width > 0 && (
          <View style={styles.clip} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.View style={[styles.clip, { transform: [{ translateX: maskX }] }]}>
              <Animated.View style={{ transform: [{ translateX: textX }] }}>
                <Text size={size} numberOfLines={wrap ? undefined : 1} style={[styles.text, { width }]} color="#A9F2C8">{text}</Text>
              </Animated.View>
            </Animated.View>
          </View>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', maxWidth: '100%' },
  bounds: { maxWidth: '100%' },
  text: { fontWeight: '700', textAlign: 'center' },
  // Two opposing translations move the clip edge while keeping the green text in place.
  clip: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
})
