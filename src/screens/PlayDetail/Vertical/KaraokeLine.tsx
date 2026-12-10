import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useIsPlay, useProgress } from '@/store/player/hook'

export default ({ text, start, end, size = 22, wrap = false }: { text: string, start: number, end: number, size?: number, wrap?: boolean }) => {
  const { nowPlayTime } = useProgress()
  const playing = useIsPlay()
  const [width, setWidth] = useState(0)
  const progress = useRef(new Animated.Value(0)).current
  const duration = Math.max(500, end - start)
  const fraction = Math.min(1, Math.max(0, (nowPlayTime * 1000 - start) / duration))

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: Math.min(1, fraction + (playing ? 350 / duration : 0)),
      duration: playing ? 350 : 0,
      easing: Easing.linear,
      useNativeDriver: false,
    })
    animation.start()
    return () => { animation.stop() }
  }, [duration, fraction, playing, progress])

  return (
    <View style={styles.row}>
      <View style={styles.bounds} onLayout={event => { setWidth(event.nativeEvent.layout.width) }}>
        <Text size={size} numberOfLines={wrap ? undefined : 1} style={styles.text} color="#FFFFFF">{text}</Text>
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[styles.ink, { width: progress.interpolate({ inputRange: [0, 1], outputRange: [0, width] }) }]}>
          <Text size={size} numberOfLines={wrap ? undefined : 1} style={[styles.text, { width }]} color="#A9F2C8">{text}</Text>
        </Animated.View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', maxWidth: '100%' },
  bounds: { maxWidth: '100%' },
  text: { fontWeight: '700', textAlign: 'center' },
  ink: { position: 'absolute', top: 0, left: 0, bottom: 0, overflow: 'hidden' },
})
