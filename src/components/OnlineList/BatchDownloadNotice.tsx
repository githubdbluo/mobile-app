import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { setNavActiveId } from '@/core/common'
import { startBatchDownload } from '@/core/downloadManager'
import { useI18n } from '@/lang'
import { popToRoot } from '@/navigation'
import commonState from '@/store/common/state'
import { useTheme } from '@/store/theme/hook'

export const useBatchDownload = () => {
  const [result, setResult] = useState<{ added: number, skipped: number } | null>(null)
  const download = async(tracks: LX.Music.MusicInfoOnline[]) => {
    const result = await startBatchDownload(tracks)
    setResult(result)
  }
  return { result, download, dismiss: () => { setResult(null) } }
}

export default ({ result, dismiss }: Pick<ReturnType<typeof useBatchDownload>, 'result' | 'dismiss'>) => {
  const t = useI18n()
  const theme = useTheme()
  if (!result) return null
  const label = result.added
    ? result.skipped ? t('dl_batch_partial', result) : t('dl_toast_added_count', { count: result.added })
    : result.skipped ? t('dl_batch_exists') : t('dl_batch_no_selection')

  const open = () => {
    setNavActiveId('nav_download')
    const detail = commonState.componentIds.songlistDetail
    if (detail) void popToRoot(detail).catch(() => {})
    dismiss()
  }
  return (
    <View style={[styles.notice, { backgroundColor: theme['c-primary-input-background'] }]}>
      <Text accessibilityLiveRegion="polite" style={styles.text} size={12}>{label}</Text>
      <Button style={styles.action} onPress={open}><Text size={12} color={theme['c-primary-font']}>{t('nav_download')}</Text></Button>
      <Button style={styles.action} accessibilityLabel={t('close')} onPress={dismiss}>
        <Icon name="close" size={12} color={theme['c-font-label']} />
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 8, marginVertical: 4, borderRadius: 7, paddingLeft: 9 },
  text: { flex: 1 },
  action: { paddingHorizontal: 7, paddingVertical: 11 },
})
