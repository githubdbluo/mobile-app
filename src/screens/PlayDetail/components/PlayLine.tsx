import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, Animated } from 'react-native'
import Text from '@/components/common/Text'
import { POSITION_RAIL_WIDTH } from '@/components/common/PositionedList'
import { createStyle } from '@/utils/tools'
import { type Lines } from 'lrc-file-parser'
import { formatPlayTime2 } from '@/utils'
import { Icon } from '@/components/common/Icon'


export interface PlayLineType {
  updateScrollInfo: (scrollInfo: NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null) => void
  updateLayoutInfo: (listLayoutInfo: { spaceHeight: number, lineHeights: number[] }) => void
  updateLyricLines: (lyricLines: Lines) => void
  setVisible: (visible: boolean) => void
}

export interface PlayLineProps {
  onPlayLine: (time: number) => void
}

const ANIMATION_DURATION = 300

export default forwardRef<PlayLineType, PlayLineProps>(({ onPlayLine }, ref) => {
  const [scrollInfo, setScrollInfo] = useState<NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null>(null)
  const [listLayoutInfo, setListLayoutInfo] = useState<{ spaceHeight: number, lineHeights: number[] }>({ spaceHeight: 0, lineHeights: [] })
  const [lyricLines, setLyricLines] = useState<Lines>([])
  const [visible, setVisible] = useState(false)
  const opsAnim = useRef<Animated.Value>(
    new Animated.Value(0),
  ).current

  const setShow = (visible: boolean) => {
    Animated.timing(opsAnim, {
      toValue: visible ? 1 : 0,
      duration: ANIMATION_DURATION,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setVisible(false)
    })
  }

  useImperativeHandle(ref, () => ({
    updateScrollInfo(scrollInfo) {
      setScrollInfo(scrollInfo)
    },
    updateLayoutInfo(listLayoutInfo) {
      setListLayoutInfo(listLayoutInfo)
    },
    updateLyricLines(lyricLines) {
      setLyricLines(lyricLines)
    },
    setVisible(visible) {
      if (visible) {
        setVisible(true)
      }
      requestAnimationFrame(() => {
        setShow(visible)
      })
      // setVisible()
    },
  }))

  if (!scrollInfo || !visible || !lyricLines.length) return null
  const { height } = scrollInfo.layoutMeasurement
  const scrollY = scrollInfo.contentOffset.y
  const focus = scrollY + height * 0.4
  let lineTop = listLayoutInfo.spaceHeight
  let cue: { time: number, top: number, height: number } | undefined
  for (const [index, rowHeight] of listLayoutInfo.lineHeights.entries()) {
    const line = lyricLines[index]
    if (!line || !Number.isFinite(rowHeight)) break
    if (lineTop + rowHeight >= focus || index === lyricLines.length - 1) {
      const panelHeight = Math.min(height, Math.max(44, rowHeight))
      const centered = lineTop - scrollY + (rowHeight - panelHeight) / 2
      cue = { time: Math.max(0, line.time / 1000), top: Math.max(0, Math.min(height - panelHeight, centered)), height: panelHeight }
      break
    }
    lineTop += rowHeight
  }
  if (!cue) return null

  const { time, top } = cue
  const timeLabel = formatPlayTime2(time)
  return (
    <Animated.View style={[styles.playLine, { top, height: cue.height, opacity: opsAnim }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={timeLabel} style={styles.target} onPress={() => { onPlayLine(time) }}>
        <Text size={12} color="#FFFFFF">{timeLabel}</Text>
        <Icon name="play" color="#FFFFFF" size={18} />
      </Pressable>
    </Animated.View>
  )
})

const styles = createStyle({
  playLine: { position: 'absolute', left: 10, right: POSITION_RAIL_WIDTH + 10, zIndex: 2 },
  target: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: 'rgba(215,245,227,0.20)',
  },
})
