import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Animated, AppState, Easing, Pressable, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { setSpText } from '@/utils/pixelRatio'
import { useWindowSize } from '@/utils/hooks'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import Header from './components/Header'
import Player from './Player'
import Lyric from './Lyric'
import KaraokeLine from './KaraokeLine'
import CoverBackdrop, { getCoverUri } from './CoverBackdrop'

const LYRIC_ROWS = [-1, 0, 1, 2]

const LyricPreview = ({ onPress }: { onPress: () => void }) => {
  const lines = useLrcSet()
  const { line } = useLrcPlay()
  const t = useI18n()
  const active = Math.max(0, line)
  const rowHeight = Math.ceil(setSpText(22) * 1.29)
  const [visibleLine, setVisibleLine] = useState(active)
  const motion = useRef(new Animated.Value(0)).current
  const moving = active === visibleLine + 1
  const first = moving ? visibleLine : active

  useLayoutEffect(() => {
    if (!moving) {
      setVisibleLine(active)
      return
    }
    motion.setValue(0)
    const animation = Animated.timing(motion, {
      toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    })
    animation.start(({ finished }) => { if (finished) setVisibleLine(active) })
    return () => { animation.stop() }
  }, [active, motion, moving])

  return (
    <Pressable style={styles.preview} accessibilityRole="button" accessibilityLabel={t('player_expand_lyrics')} onPress={onPress}>
      {lines.length ? (
        <View style={[styles.lyricWindow, { height: rowHeight * LYRIC_ROWS.length }]}>
          <Animated.View style={{ transform: [{ translateY: moving ? motion.interpolate({ inputRange: [0, 1], outputRange: [0, -rowHeight] }) : 0 }] }}>
            {(moving ? [...LYRIC_ROWS, 3] : LYRIC_ROWS).map(offset => {
              const index = first + offset
              const text = lines[index]?.text ?? ' '
              const current = index === active
              const outgoing = moving && index === visibleLine
              return (
                <View key={index + ':' + text} style={{ height: rowHeight }}>
                  <Animated.View style={[styles.lineLayer, {
                    opacity: current ? (moving ? motion.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 0) : outgoing ? motion : 1,
                  }]}>
                    <Text numberOfLines={1} size={14} style={styles.previewLine} color="#D2DBDA">{text}</Text>
                  </Animated.View>
                  {outgoing && (
                    <Animated.View style={[styles.lineLayer, { opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
                      <Text numberOfLines={1} size={22} style={styles.previewLine} color="#A9F2C8">{text}</Text>
                    </Animated.View>
                  )}
                  {current && (
                    <Animated.View style={[styles.lineLayer, { opacity: moving ? motion : 1 }]}>
                      <KaraokeLine text={text} start={lines[index]?.time ?? 0}
                        end={lines[index + 1]?.time ?? (lines[index]?.time ?? 0) + 3500} />
                    </Animated.View>
                  )}
                </View>
              )
            })}
          </Animated.View>
        </View>
      ) : <Text style={styles.previewLine} color="#D2DBDA">{t('player_no_lyrics')}</Text>}
    </Pressable>
  )
}

export default memo(() => {
  const [expanded, setExpanded] = useState(false)
  const showLyricRef = useRef(false)
  const music = usePlayerMusicInfo()
  const { width, height } = useWindowSize()
  const t = useI18n()
  const coverHeight = Math.min(height * 0.60, width * 1.30)
  const toggle = () => {
    const next = !showLyricRef.current
    showLyricRef.current = next
    setExpanded(next)
    if (next && !commonState.componentIds.comment) screenkeepAwake()
    else screenUnkeepAwake()
  }

  useEffect(() => {
    let appstateListener = AppState.addEventListener('change', (state) => {
      switch (state) {
        case 'active':
          if (showLyricRef.current && !commonState.componentIds.comment) screenkeepAwake()
          break
        case 'background':
          screenUnkeepAwake()
          break
      }
    })

    const handleComponentIdsChange = (ids: CommonState['componentIds']) => {
      // A06-013：上游原样这里少了 showLyricRef 判断 —— AppState 分支要求「显示歌词页
      // 且无评论页」，本分支只要无评论就开常亮。停在第 1 页（封面/播放器页）关掉评论后
      // 会错误地保持屏幕常亮（白耗电）。补齐与 AppState 分支一致的条件。
      if (ids.comment) screenUnkeepAwake()
      else if (showLyricRef.current && AppState.currentState == 'active') screenkeepAwake()
    }

    global.state_event.on('componentIdsUpdated', handleComponentIdsChange)

    return () => {
      global.state_event.off('componentIdsUpdated', handleComponentIdsChange)
      appstateListener.remove()
      screenUnkeepAwake()
    }
  }, [])

  return (
    <View style={styles.page}>
      <CoverBackdrop uri={getCoverUri(music.pic)} coverHeight={coverHeight} expanded={expanded} />
      <Header />
      <View style={styles.content}>
        {expanded ? (
          <>
            <Lyric onToggle={toggle} />
            <Pressable accessibilityRole="button" onPress={toggle} style={styles.collapse}>
              <Text color="#D2DBDA" size={12}>{t('player_close_lyrics')}</Text>
            </Pressable>
          </>
        ) : <LyricPreview onPress={toggle} />}
      </View>
      <Player />
    </View>
  )
})

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#18242B' },
  content: { flex: 1, justifyContent: 'flex-end' },
  preview: { paddingHorizontal: 18, paddingVertical: 9, gap: 3, minHeight: 102, justifyContent: 'center' },
  previewLine: { textAlign: 'center' },
  lyricWindow: { overflow: 'hidden' },
  lineLayer: { ...StyleSheet.absoluteFillObject, justifyContent: 'center' },
  collapse: { padding: 6, alignItems: 'center' },
})
