import PositionedList from '@/components/common/PositionedList'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { searchArtists, isArtistSource, type ArtistResult, type ArtistSource } from '@/core/search/artist'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import type { MusicListType } from './MusicList'

export default forwardRef<MusicListType, { onArtist: (name: string, source: ArtistResult['source']) => void }>(({ onArtist }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const sourceName = useSettingValue('common.sourceNameType')
  const [items, setItems] = useState<ArtistResult[]>([])
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading')
  const request = useRef({ text: '', source: 'all' as ArtistSource, page: 0, more: false, loading: false })
  useEffect(() => () => { request.current = { text: '', source: 'all', page: 0, more: false, loading: false } }, [])

  const load = async(current: typeof request.current) => {
    if (current.loading || !current.text) return
    current.loading = true
    const page = current.page + 1
    setStatus('loading')
    try {
      const result = await searchArtists(current.text, current.source, page)
      if (current !== request.current) return
      setItems(previous => {
        const rows = page === 1 ? [] : previous
        return [...new Map([...rows, ...result.items].map(item => [item.source + ':' + item.id, item])).values()]
      })
      current.page = page
      current.more = result.more
      setStatus('idle')
    } catch {
      if (current === request.current) setStatus('error')
    } finally {
      current.loading = false
    }
  }

  useImperativeHandle(ref, () => ({
    loadList(text, source) {
      const current = { text, source: isArtistSource(source) ? source : 'all' as const, page: 0, more: false, loading: false }
      request.current = current
      setItems([])
      void load(current)
    },
  }), [])

  return (
    <PositionedList
      data={items}
      keyExtractor={item => item.source + ':' + item.id}
      keyboardShouldPersistTaps="handled"
      onEndReached={() => { if (request.current.more && status === 'idle') void load(request.current) }}
      ListEmptyComponent={status === 'idle' ? <Text style={styles.message}>{t('artist_empty')}</Text> : null}
      ListFooterComponent={status === 'error'
        ? <Button style={styles.message} onPress={() => { void load(request.current) }}><Text>{t('artist_retry')}</Text></Button>
        : status === 'loading' ? <Text style={styles.message}>{t('artist_loading')}</Text> : null}
      renderItem={({ item }) => (
        <Button style={styles.row} onPress={() => { onArtist(item.name, item.source) }}>
          {item.image
            ? <Image style={styles.image} source={{ uri: item.image }} />
            : <View style={[styles.image, styles.placeholder, { backgroundColor: theme['c-primary-light-200-alpha-700'] }]}>
                <Icon name="album" color={theme['c-primary-font']} size={18} />
              </View>}
          <View style={styles.name}>
            <Text numberOfLines={1}>{item.name}</Text>
            <Text size={11} color={theme['c-font-label']}>{t(`source_${sourceName}_${item.source}`)}</Text>
          </View>
          <Icon name="chevron-right" size={12} color={theme['c-font-label']} />
        </Button>
      )}
    />
  )
})

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 12 },
  image: { width: 46, height: 46, borderRadius: 23 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1 },
  message: { padding: 14, alignItems: 'center', textAlign: 'center' },
})
