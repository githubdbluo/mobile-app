import { useMemo, useState } from 'react'
import { FlatList, ScrollView, TouchableOpacity, View, type ListRenderItemInfo } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import { useDownloadList } from '@/store/download/hook'
import {
  clearCompleted,
  moveTask,
  openDownloadedFile,
  pauseAllDownload,
  pauseDownload,
  playDownload,
  removeDownload,
  resumeAllDownload,
  resumeDownload,
  retryDownload,
  shareDownloadedFile,
} from '@/core/downloadManager'
import { QUALITY_NAMES } from '@/components/OnlineList/QualitySelect'
import { useI18n } from '@/lang'

const formatSize = (bytes: number) => {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

type TFn = ReturnType<typeof useI18n>
const failReasonText = (code: LX.Download.DownloadErrorReason | undefined, t: TFn): string => {
  switch (code) {
    case 'network': return t('dl_fail_network')
    case 'cellular': return t('dl_fail_cellular')
    case 'noSource': return t('dl_fail_noSource')
    case 'noWrite': return t('dl_fail_noWrite')
    case 'noSpace': return t('dl_fail_noSpace')
    case 'unknown': return t('dl_fail_unknown')
    default: return ''
  }
}

const getStatusInfo = (item: LX.Download.ListItem, t: TFn): { text: string, isProgress: boolean } => {
  if (item.status === 'error') {
    // 失败原因由 errorCode 翻译，error 里只保留原始信息（HTTP 码/异常文本）
    const reason = failReasonText(item.errorCode, t)
    // 已知原因只显示本地化标签；只有未知原因才附原始报错，避免英文界面冒出中文异常文本。
    // 冒号/括号交给三语模板，英文用半角、中文用全角，不在代码里拼标点。
    const detail = item.errorCode === 'unknown' && item.error ? item.error : ''
    const status = t('dl_status_error')
    const text = detail
      ? t('dl_error_status_detail', { status, reason, detail })
      : reason
        ? t('dl_error_status', { status, reason })
        : status
    return { text, isProgress: false }
  }
  // 原生层写入的状态键优先（获取信息中 / 非WiFi已暂停 / 等待重试），避免展示存储里的中文
  if (item.statusKey) {
    const key = item.statusKey as Parameters<TFn>[0]
    const values = item.statusParams as Parameters<TFn>[1]
    return { text: values ? t(key, values) : t(key), isProgress: item.status === 'run' }
  }
  switch (item.status) {
    case 'waiting': return { text: t('dl_status_waiting'), isProgress: false }
    case 'run': return { text: t('dl_status_running'), isProgress: true }
    case 'pause': return { text: t('dl_status_paused'), isProgress: false }
    case 'completed': return { text: t('dl_status_completed'), isProgress: false }
    default: return { text: t('dl_status_error'), isProgress: false }
  }
}

const FILTERS = ['all', 'running', 'pending', 'failed', 'completed'] as const
type Filter = typeof FILTERS[number]

export default () => {
  const theme = useTheme()
  const t = useI18n()
  const list = useDownloadList()
  const [filter, setFilter] = useState<Filter>('all')
  const groups = useMemo(() => ({
    all: list,
    running: list.filter(task => !task.isComplate && task.status === 'run'),
    pending: list.filter(task => !task.isComplate && (task.status === 'waiting' || task.status === 'pause')),
    failed: list.filter(task => !task.isComplate && task.status === 'error'),
    completed: list.filter(task => task.isComplate),
  }), [list])
  const hasActiveDownloading = groups.running.length > 0 || groups.pending.some(task => task.status === 'waiting')
  const hasPaused = groups.pending.some(task => task.status === 'pause')

  const retryFailed = async() => {
    for (const task of groups.failed) await retryDownload(task.id)
  }

  const handlePlay = (item: LX.Download.ListItem) => {
    const index = groups.completed.findIndex(t => t.id === item.id)
    if (index < 0) return
    void playDownload(index)
  }

  const renderItem = ({ item }: ListRenderItemInfo<LX.Download.ListItem>) => {
    const statusInfo = getStatusInfo(item, t)
    const isCompleted = item.isComplate
    const isActive = !isCompleted

    return (
      <View style={{ ...styles.item, backgroundColor: theme['c-content-background'] }}>
        <View style={styles.itemMain}>
          <View style={styles.itemInfo}>
            <Text numberOfLines={1} style={styles.itemName} size={14}>{item.metadata.musicInfo.name}</Text>
            <Text numberOfLines={1} style={styles.itemSinger} size={12} color={theme['c-font-label']}>{item.metadata.musicInfo.singer || t('dl_unknown_singer')}</Text>
          </View>
          <View style={styles.itemActions}>
            {
              isCompleted
                ? (
                    <>
                      <Button style={styles.itemBtn} onPress={() => { handlePlay(item) }}>
                        <Text color={theme['c-primary-font']} size={12}>{t('dl_action_play')}</Text>
                      </Button>
                      <Button style={styles.itemBtn} onPress={() => { void shareDownloadedFile(item.id) }}>
                        <Text color={theme['c-font-label']} size={12}>{t('dl_action_share')}</Text>
                      </Button>
                      <Button style={styles.itemBtn} onPress={() => { void openDownloadedFile(item.id) }}>
                        <Text color={theme['c-font-label']} size={12}>{t('dl_action_open')}</Text>
                      </Button>
                      <Button style={styles.itemBtn} onPress={() => { void removeDownload(item.id) }}>
                        <Text color={theme['c-font-label']} size={12}>{t('dl_action_delete')}</Text>
                      </Button>
                    </>
                  )
                : item.status === 'error'
                  ? (
                      <>
                        <Button style={styles.itemBtn} onPress={() => { void retryDownload(item.id) }}>
                          <Text color={theme['c-primary-font']} size={12}>{t('dl_action_retry')}</Text>
                        </Button>
                        <Button style={styles.itemBtn} onPress={() => { void removeDownload(item.id) }}>
                          <Text color={theme['c-font-label']} size={12}>{t('dl_action_delete')}</Text>
                        </Button>
                      </>
                    )
                  : item.status === 'pause'
                    ? (
                        <>
                          <Button style={styles.itemBtn} onPress={() => { void resumeDownload(item.id) }}>
                            <Text color={theme['c-primary-font']} size={12}>{t('dl_action_resume')}</Text>
                          </Button>
                          <Button style={styles.itemBtn} onPress={() => { void removeDownload(item.id) }}>
                            <Text color={theme['c-font-label']} size={12}>{t('dl_action_delete')}</Text>
                          </Button>
                        </>
                      )
                    : (
                        <>
                          <Button style={styles.itemBtn} onPress={() => { void pauseDownload(item.id) }}>
                            <Text color={theme['c-font-label']} size={12}>{t('dl_action_pause')}</Text>
                          </Button>
                          <Button style={styles.itemBtn} onPress={() => { void removeDownload(item.id) }}>
                            <Text color={theme['c-font-label']} size={12}>{t('dl_action_cancel')}</Text>
                          </Button>
                        </>
                      )
              }
          </View>
        </View>

        {/* 进度条 */}
        {
          statusInfo.isProgress || item.status === 'waiting' || item.status === 'run'
            ? (
                <View style={styles.progressArea}>
                  {
                    item.total > 0
                      ? (
                          <View style={styles.progressRow}>
                            <View style={styles.progressBar}>
                              <View style={{ ...styles.progressInner, backgroundColor: theme['c-primary'], width: `${Math.min(100, Math.round(item.progress * 100))}%` }} />
                            </View>
                            <Text style={styles.progressPercent} size={12} color={theme['c-font-label']}>
                              {`${Math.min(100, Math.round(item.progress * 100))}%`}
                            </Text>
                          </View>
                        )
                      // 服务端没给 Content-Length 时 total 为 0，画空条会显示成"卡在 0%"，这里只报已下载量
                      : null
                  }
                  {
                    item.speed || item.downloaded > 0
                      ? (
                          <Text numberOfLines={1} style={styles.progressText} size={11} color={theme['c-font-label']}>
                            {item.total > 0
                              ? `${item.speed ? `${item.speed} · ` : ''}${formatSize(item.downloaded)}/${formatSize(item.total)}`
                              : `${item.speed ? `${item.speed} · ` : ''}${t('dl_downloaded', { size: formatSize(item.downloaded) })}`}
                          </Text>
                        )
                      : null
                  }
                </View>
              )
            : null
        }

        {/* 失败时显示已下载大小 */}
        {
          item.status === 'error' && item.downloaded > 0
            ? <Text style={styles.progressText} size={11} color={theme['c-font-label']}>{t('dl_downloaded', { size: formatSize(item.downloaded) })}</Text>
            : null
        }

        {/* 已完成显示音质和文件名 */}
        {
          isCompleted
            ? (
                <>
                  <Text numberOfLines={1} style={styles.filePathText} size={11} color={theme['c-font-label']}>{t('dl_quality', { quality: QUALITY_NAMES[item.metadata.quality] ? t(QUALITY_NAMES[item.metadata.quality] as Parameters<typeof t>[0]) : item.metadata.quality })}</Text>
                  <Text numberOfLines={1} style={styles.filePathText} size={11} color={theme['c-font-label']}>{item.metadata.fileName}</Text>
                </>
              )
            : null
        }

        {/* 未完成任务显示排序按钮 */}
        {
          isActive && !isCompleted
            ? (
                <View style={styles.sortArea}>
                  <TouchableOpacity onPress={() => { void moveTask(item.id, 'up') }} style={styles.sortBtn}>
                    <Text size={11} color={theme['c-font-label']}>{t('dl_action_move_up')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { void moveTask(item.id, 'down') }} style={styles.sortBtn}>
                    <Text size={11} color={theme['c-font-label']}>{t('dl_action_move_down')}</Text>
                  </TouchableOpacity>
                </View>
              )
            : null
        }
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map(id => (
            <Button key={id} accessibilityRole="tab" accessibilityState={{ selected: filter === id }}
              style={[styles.filter, { backgroundColor: filter === id ? theme['c-primary-light-200-alpha-700'] : theme['c-content-background'] }]}
              onPress={() => { setFilter(id) }}>
              <Text color={filter === id ? theme['c-primary-font-active'] : theme['c-font-label']}>
                {t(`dl_filter_${id}`)} {groups[id].length}
              </Text>
            </Button>
          ))}
        </ScrollView>
      </View>
      <View style={styles.actions}>
        {!!groups.failed.length && (filter === 'all' || filter === 'failed') &&
          <Button style={styles.filter} onPress={() => { void retryFailed() }}>
            <Text color={theme['c-primary-font']}>{t('dl_retry_failed')}</Text>
          </Button>}
        {hasActiveDownloading && (filter === 'all' || filter === 'running' || filter === 'pending') &&
          <Button style={styles.filter} onPress={() => { void pauseAllDownload() }}>
            <Text color={theme['c-primary-font']}>{t('dl_action_pause_all')}</Text>
          </Button>}
        {hasPaused && (filter === 'all' || filter === 'pending') &&
          <Button style={styles.filter} onPress={() => { void resumeAllDownload() }}>
            <Text color={theme['c-primary-font']}>{t('dl_action_resume_all')}</Text>
          </Button>}
        {!!groups.completed.length && filter === 'completed' &&
          <Button style={styles.filter} onPress={() => { void clearCompleted() }}>
            <Text color={theme['c-primary-font']}>{t('dl_action_clear_completed')}</Text>
          </Button>}
      </View>
      <FlatList
        data={groups[filter]}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text size={14} color={theme['c-font-label']}>{t('dl_empty')}</Text>
            {!list.length && <Text size={12} color={theme['c-font-label']} style={styles.emptyTip}>{t('dl_empty_tip')}</Text>}
          </View>
        }
      />
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  filters: { paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
  filter: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  listContent: {
    paddingLeft: 12,
    paddingRight: 12,
    paddingBottom: 20,
  },
  item: {
    borderRadius: 6,
    marginBottom: 8,
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 10,
    paddingBottom: 10,
  },
  itemMain: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
    marginRight: 8,
  },
  itemName: {
    marginBottom: 2,
  },
  itemSinger: {
    marginBottom: 0,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  itemBtn: {
    marginLeft: 6,
    paddingLeft: 10,
    paddingRight: 10,
    paddingTop: 5,
    paddingBottom: 5,
  },
  progressArea: {
    marginTop: 8,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(128,128,128,0.35)',
    overflow: 'hidden',
  },
  progressInner: {
    height: '100%',
    borderRadius: 3,
  },
  progressPercent: {
    marginLeft: 8,
    minWidth: 34,
    textAlign: 'right',
  },
  progressText: {
    marginTop: 4,
  },
  filePathText: {
    marginTop: 4,
  },
  sortArea: {
    flexDirection: 'row',
    marginTop: 6,
    justifyContent: 'flex-end',
  },
  sortBtn: {
    marginLeft: 12,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingLeft: 30,
    paddingRight: 30,
  },
  emptyTip: {
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
})
