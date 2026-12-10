import PositionedList from '@/components/common/PositionedList'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { type FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import TrackArtwork from '@/components/common/TrackArtwork'
import { LIST_IDS } from '@/config/constant'
import { getList } from '@/core/player/playInfo'
import { playListById } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useDownloadList } from '@/store/download/hook'
import listState from '@/store/list/state'
import { usePlayInfo, usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'

export type PlayListModalType = ModalType
const ROW_HEIGHT = 56
type QueueItem = LX.Download.ListItem | LX.Music.MusicInfo

const Queue = ({ close }: { close: () => void }) => {
  const theme = useTheme()
  const t = useI18n()
  const { height } = useWindowDimensions()
  const { musicInfo, listId: songListId, isTempPlay } = usePlayMusicInfo()
  const { playerListId } = usePlayInfo()
  const liveDownloads = useDownloadList()
  const [, update] = useState(0)
  const ref = useRef<FlatList<QueueItem>>(null)
  const listId = (isTempPlay ? playerListId : songListId) ?? playerListId
  const list = listId === LIST_IDS.DOWNLOAD ? liveDownloads.filter(item => item.isComplate) : getList(listId)
  const current = (list as QueueItem[]).findIndex(entry => entry.id === musicInfo?.id)
  const name = listId === LIST_IDS.DOWNLOAD ? t('nav_download')
    : listState.allList.find(entry => entry.id === listId)?.name ?? (listId === LIST_IDS.TEMP ? listState.tempList.name : t('player_queue_label'))

  useEffect(() => {
    const onUpdate = (ids: string[]) => { if (listId && ids.includes(listId)) update(number => number + 1) }
    global.app_event.on('myListMusicUpdate', onUpdate)
    return () => { global.app_event.off('myListMusicUpdate', onUpdate) }
  }, [listId])

  return (
    <View style={styles.sheet}>
      <View style={[styles.card, { height: Math.min(height * 0.63, Math.max(115, list.length * ROW_HEIGHT + 44)), backgroundColor: theme['c-content-background'] }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle} size={16} numberOfLines={1}>{name}</Text>
          <Text size={12} color={theme['c-font-label']}>{current >= 0 ? current + 1 + ' / ' : ''}{list.length}</Text>
          <Button accessibilityLabel={t('close')} onPress={close} style={styles.close}>
            <Icon name="close" size={15} color={theme['c-font']} />
          </Button>
        </View>
        <PositionedList<QueueItem>
          key={listId ?? ''}
          ref={ref}
          data={list}
          initialScrollIndex={current < 0 ? undefined : current}
          getItemLayout={(_data, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
          keyExtractor={(item, index) => item.id + '-' + index}
          ListEmptyComponent={<Text style={styles.empty} color={theme['c-font-label']}>{t('play_list_empty')}</Text>}
          renderItem={({ item, index }) => {
            const download = 'progress' in item ? item : null
            const track = 'progress' in item ? item.metadata.musicInfo : item
            const file = download?.metadata.filePath ?? (track.source === 'local' ? track.meta.filePath : undefined)
            return (
              <Button style={[styles.row, { borderBottomColor: theme['c-border-background'], backgroundColor: index === current ? theme['c-primary-background-hover'] : undefined }]}
                onPress={() => { if (listId) void playListById(listId, item.id); close() }}>
                <Text size={12} color={theme['c-font-label']} style={styles.index}>{index + 1}</Text>
                <TrackArtwork size={38} track={track} file={file} />
                <View style={styles.song}>
                  <Text numberOfLines={1} size={14} color={index === current ? theme['c-primary-font-active'] : undefined}>{track.name}</Text>
                  <Text numberOfLines={1} size={11} color={theme['c-font-label']}>{track.singer}</Text>
                </View>
                <Text size={11} color={theme['c-font-label']}>{track.interval}</Text>
              </Button>
            )
          }}
        />
      </View>
    </View>
  )
}

export default forwardRef<ModalType>((_props, ref) => {
  const modal = useRef<ModalType>(null)
  const [visible, setVisible] = useState(false)
  const close = () => modal.current?.setVisible(false)
  useImperativeHandle(ref, () => ({
    setVisible(value) {
      setVisible(value)
      modal.current?.setVisible(value)
    },
  }), [])

  return (
    <Modal ref={modal} bgColor="rgba(0,0,0,0.4)" statusBarPadding={false} animationType="slide" onHide={() => { setVisible(false) }}>
      {visible && <Queue close={close} />}
    </Modal>
  )
})

const styles = StyleSheet.create({
  sheet: { flex: 1, justifyContent: 'flex-end' },
  card: { borderTopLeftRadius: 15, borderTopRightRadius: 15, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', height: 44, paddingLeft: 15 },
  headerTitle: { flex: 1, fontWeight: '600' },
  close: { width: 46, alignItems: 'center', justifyContent: 'center', height: 44 },
  row: { height: ROW_HEIGHT, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 9, paddingRight: 14 },
  index: { width: 32, textAlign: 'center' },
  song: { flex: 1 },
  empty: { textAlign: 'center', padding: 14 },
})
