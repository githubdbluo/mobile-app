import { memo, useEffect, useRef, useState } from 'react'
import { Animated, AppState, Easing, Pressable, StyleSheet, View } from 'react-native'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useWindowSize } from '@/utils/hooks'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import Header from './components/Header'
import Player from './Player'
import Lyric from './Lyric'
import KaraokeLine from './KaraokeLine'
import CoverBackdrop, { getCoverUri } from './CoverBackdrop'

const LyricPreview = ({ onPress }: { onPress: () => void }) => {
  const lines = useLrcSet()
  const { line } = useLrcPlay()
  const t = useI18n()
  const active = Math.max(0, line)
  const translate = useRef(new Animated.Value(0)).current
  const previous = useRef(active)

  useEffect(() => {
    const advance = active === previous.current + 1
    previous.current = active
    if (!advance) { translate.setValue(0); return }
    translate.setValue(17)
    const animation = Animated.timing(translate, {
      toValue: 0, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    })
    animation.start()
    return () => { animation.stop() }
  }, [active, translate])

  return (
    <Pressable style={styles.preview} accessibilityRole="button" accessibilityLabel={t('player_expand_lyrics')} onPress={onPress}>
      {lines.length ? (
        <Animated.View style={[styles.lyricStack, { transform: [{ translateY: translate }] }]}>
          <Text numberOfLines={1} size={14} style={styles.previewLine} color="#D2DBDA">{lines[active - 1]?.text ?? ' '}</Text>
          <KaraokeLine key={active + ':' + lines[active]?.text} text={lines[active]?.text ?? ' '}
            start={lines[active]?.time ?? 0} end={lines[active + 1]?.time ?? (lines[active]?.time ?? 0) + 3500} />
          <Text numberOfLines={1} size={14} style={styles.previewLine} color="#D2DBDA">{lines[active + 1]?.text ?? ' '}</Text>
          <Text numberOfLines={1} size={14} style={styles.previewLine} color="#D2DBDA">{lines[active + 2]?.text ?? ' '}</Text>
        </Animated.View>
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
  lyricStack: { gap: 3 },
  collapse: { padding: 6, alignItems: 'center' },
})
