import PositionedList from '@/components/common/PositionedList'
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import { useTrackLabel } from '@/components/common/useTrackLabel'
import TrackArtwork from '@/components/common/TrackArtwork'
import { Icon } from '@/components/common/Icon'
import { useHomeQuery } from '../../HeaderSearch'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { observePlayHistory, type HistoryEntry } from '@/core/player/playHistory'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { dateFormat } from '@/utils'

const dayOf = (playedAt: number) => dateFormat(playedAt, 'Y-M-D')

const HistoryTrackText = ({ music, date }: { music: LX.Music.MusicInfo, date?: string }) => {
  const theme = useTheme()
  const label = useTrackLabel(music)
  return (
    <View style={styles.name}>
      <Text numberOfLines={1}>{label.name}</Text>
      <Text numberOfLines={1} size={11} color={theme['c-font-label']}>
        {[label.singer, date].filter(Boolean).join(' · ')}
      </Text>
    </View>
  )
}

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selectedDay, setSelectedDay] = useState('')
  const query = useHomeQuery('history')
  useEffect(() => observePlayHistory(setHistory), [])

  const days = useMemo(() => [...new Set(history.map(entry => dayOf(entry.playedAt)))], [history])
  const dayIndex = Math.max(0, days.indexOf(selectedDay))
  const day = days[dayIndex]
  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return history.filter(({ music, playedAt }) => needle
      ? (music.name + ' ' + music.singer).toLocaleLowerCase().includes(needle)
      : dayOf(playedAt) === day)
  }, [history, query, day])

  const play = async(index: number) => {
    await setTempList('play_history', matches.map(entry => entry.music))
    await playList(LIST_IDS.TEMP, index)
  }
  const moveDay = (offset: number) => { setSelectedDay(days[dayIndex + offset] ?? '') }

  return (
    <View style={styles.page}>
      {!query.trim() && !!day &&
        <View style={[styles.toolbar, { borderBottomColor: theme['c-border-background'] }]}>
          <Button style={styles.arrow} disabled={dayIndex >= days.length - 1} onPress={() => { moveDay(1) }}>
            <Icon name="chevron-left" size={14} color={theme['c-font']} />
          </Button>
          <Text style={styles.day}>{day}</Text>
          <Button style={styles.arrow} disabled={!dayIndex} onPress={() => { moveDay(-1) }}>
            <Icon name="chevron-right" size={14} color={theme['c-font']} />
          </Button>
        </View>}
      <PositionedList
        data={matches}
        keyExtractor={(entry, index) => entry.playedAt + '-' + index}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.empty}>{t('history_empty')}</Text>}
        renderItem={({ item: { music, playedAt }, index }) => (
          <Button style={styles.track} onPress={() => { void play(index) }}>
            <TrackArtwork track={music} size={40} />
            <HistoryTrackText music={music} date={query.trim() ? dayOf(playedAt) : undefined} />
            <Text size={11} color={theme['c-font-label']}>{music.interval}</Text>
          </Button>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  arrow: { padding: 12 },
  day: { flex: 1, textAlign: 'center' },
  empty: { padding: 16, textAlign: 'center' },
  track: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  name: { flex: 1 },
})
