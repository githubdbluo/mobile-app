import { useEffect, useMemo, useState } from 'react'
import { FlatList, Image, StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import Input from '@/components/common/Input'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { observePlayHistory, type HistoryEntry } from '@/core/player/playHistory'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { dateFormat } from '@/utils'

const dayOf = (playedAt: number) => dateFormat(playedAt, 'Y-M-D')

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selectedDay, setSelectedDay] = useState('')
  const [query, setQuery] = useState('')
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
      <View style={[styles.toolbar, { borderBottomColor: theme['c-border-background'] }]}>
        <Input placeholder={t('history_search')} value={query} onChangeText={setQuery} clearBtn />
      </View>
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
      <FlatList
        data={matches}
        keyExtractor={(entry, index) => entry.playedAt + '-' + index}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.empty}>{t('history_empty')}</Text>}
        renderItem={({ item: { music, playedAt }, index }) => (
          <Button style={styles.track} onPress={() => { void play(index) }}>
            {music.meta.picUrl
              ? <Image source={{ uri: music.meta.picUrl }} style={styles.artwork} />
              : <View style={[styles.artwork, styles.placeholder, { backgroundColor: theme['c-primary-light-200-alpha-700'] }]}>
                  <Icon name="album" size={18} color={theme['c-primary-font']} />
                </View>}
            <View style={styles.name}>
              <Text numberOfLines={1}>{music.name}</Text>
              <Text numberOfLines={1} size={11} color={theme['c-font-label']}>
                {music.singer}{query.trim() ? ' · ' + dayOf(playedAt) : ''}
              </Text>
            </View>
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
  artwork: { width: 40, height: 40, borderRadius: 5 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  name: { flex: 1 },
})
