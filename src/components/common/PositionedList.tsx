import { forwardRef, useCallback, useMemo, useRef, useState, type ForwardedRef, type RefAttributes } from 'react'
import { FlatList, PanResponder, StyleSheet, View, type FlatListProps } from 'react-native'
import Button from './Button'
import { Icon } from './Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export const POSITION_RAIL_WIDTH = 28
const THUMB_HEIGHT = 30
const limit = (number: number, min: number, max: number) => Math.min(max, Math.max(min, number))

type Props<T> = FlatListProps<T> & { onPositionSeek?: (active: boolean) => void }

function PositionedList<T>({ style, onLayout, onScroll, onContentSizeChange, onPositionSeek, ...props }: Props<T>, ref: ForwardedRef<FlatList<T>>) {
  const t = useI18n()
  const theme = useTheme()
  const list = useRef<FlatList<T> | null>(null)
  const [viewport, setViewport] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  const [trackHeight, setTrackHeight] = useState(0)
  const [offset, setOffset] = useState(0)
  const dragStart = useRef(0)
  const lastY = useRef(-1)
  const showRail = !props.horizontal && (props.data?.length ?? 0) > 1
  const maxOffset = Math.max(0, contentHeight - viewport)
  const canSeek = showRail && viewport > 70 && maxOffset > 1

  const setRef = useCallback((value: FlatList<T> | null) => {
    list.current = value
    if (typeof ref === 'function') ref(value)
    else if (ref) ref.current = value
  }, [ref])
  const navigate = useCallback((position: number) => {
    const next = limit(position, 0, maxOffset)
    setOffset(next)
    list.current?.scrollToOffset({ offset: next, animated: false })
  }, [maxOffset])

  const pan = useMemo(() => {
    const seek = (y: number, force = false) => {
      if (!canSeek || trackHeight <= 0) return
      const snapped = limit(y, 0, trackHeight)
      if (!force && Math.abs(snapped - lastY.current) < 2) return
      lastY.current = snapped
      navigate(snapped / trackHeight * maxOffset)
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => canSeek,
      onMoveShouldSetPanResponder: () => canSeek,
      onPanResponderGrant: event => {
        onPositionSeek?.(true)
        dragStart.current = event.nativeEvent.locationY
        seek(dragStart.current, true)
      },
      onPanResponderMove: (_event, gesture) => { seek(dragStart.current + gesture.dy) },
      onPanResponderRelease: (_event, gesture) => {
        seek(dragStart.current + gesture.dy, true)
        onPositionSeek?.(false)
      },
      onPanResponderTerminate: () => { onPositionSeek?.(false) },
    })
  }, [canSeek, maxOffset, navigate, onPositionSeek, trackHeight])

  const thumbHeight = Math.min(trackHeight, THUMB_HEIGHT)
  const thumbTop = maxOffset ? limit(offset / maxOffset, 0, 1) * (trackHeight - thumbHeight) : 0
  const tint = theme['c-font-label']

  return (
    <View style={[styles.frame, style]}>
      <FlatList
        {...props}
        ref={setRef}
        style={styles.list}
        showsVerticalScrollIndicator={showRail ? false : props.showsVerticalScrollIndicator}
        onLayout={event => {
          setViewport(event.nativeEvent.layout.height)
          onLayout?.(event)
        }}
        onContentSizeChange={(width, height) => {
          setContentHeight(height)
          onContentSizeChange?.(width, height)
        }}
        scrollEventThrottle={props.scrollEventThrottle ?? 32}
        onScroll={event => {
          setOffset(event.nativeEvent.contentOffset.y)
          onScroll?.(event)
        }}
      />
      {showRail && <View style={styles.rail}>
        {canSeek && <>
          <Button style={styles.arrow} accessibilityRole="button" accessibilityLabel={t('list_jump_first')} onPress={() => { onPositionSeek?.(true); navigate(0); onPositionSeek?.(false) }}>
            <Icon name="chevron-right" size={13} style={styles.up} color={tint} />
          </Button>
          <View style={styles.track} {...pan.panHandlers} onLayout={event => { setTrackHeight(event.nativeEvent.layout.height) }}>
            <View pointerEvents="none" style={[styles.rule, { backgroundColor: theme['c-border-background'] }]} />
            <View pointerEvents="none" style={[styles.thumb, { height: thumbHeight, top: thumbTop, backgroundColor: tint }]} />
          </View>
          <Button style={styles.arrow} accessibilityRole="button" accessibilityLabel={t('list_jump_last')} onPress={() => { onPositionSeek?.(true); navigate(maxOffset); onPositionSeek?.(false) }}>
            <Icon name="chevron-right" size={13} style={styles.down} color={tint} />
          </Button>
        </>}
      </View>}
    </View>
  )
}

export default forwardRef(PositionedList) as <T>(props: Props<T> & RefAttributes<FlatList<T>>) => JSX.Element

const styles = StyleSheet.create({
  frame: { flexDirection: 'row', flexGrow: 1, flexShrink: 1 },
  list: { flex: 1 },
  rail: { width: POSITION_RAIL_WIDTH, alignSelf: 'stretch' },
  track: { flex: 1, alignItems: 'center' },
  rule: { width: 2, height: '100%', borderRadius: 1 },
  thumb: { width: 7, borderRadius: 4, position: 'absolute', left: (POSITION_RAIL_WIDTH - 7) / 2, opacity: 0.58 },
  arrow: { height: 30, alignItems: 'center', justifyContent: 'center' },
  up: { transform: [{ rotate: '-90deg' }] },
  down: { transform: [{ rotate: '90deg' }] },
})
