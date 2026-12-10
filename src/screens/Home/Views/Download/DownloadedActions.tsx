import { useRef } from 'react'
import { StyleSheet } from 'react-native'
import Button, { type BtnType } from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import Menu, { type MenuType } from '@/components/common/Menu'
import { openDownloadedFile, removeDownload, shareDownloadedFile } from '@/core/downloadManager'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export default ({ id, onPlay }: { id: string, onPlay: () => void }) => {
  const t = useI18n()
  const theme = useTheme()
  const anchor = useRef<BtnType>(null)
  const menu = useRef<MenuType>(null)
  const menus = [
    { action: 'share', label: t('dl_action_share') },
    { action: 'open', label: t('dl_action_open') },
  ] as const

  return (
    <>
      <Button style={styles.button} accessibilityLabel={t('dl_action_play')} onPress={onPlay}>
        <Icon name="play" size={17} color={theme['c-primary-font']} />
      </Button>
      <Button style={styles.button} accessibilityLabel={t('dl_action_delete')} onPress={() => { void removeDownload(id) }}>
        <Icon name="remove" size={17} color={theme['c-font-label']} />
      </Button>
      <Button ref={anchor} style={styles.button} accessibilityLabel={t('player_more_label')} onPress={() => {
        anchor.current?.measure((_x, _y, w, h, x, y) => menu.current?.show({ w, h, x, y }, { width: 112 }))
      }}>
        <Icon name="dots-vertical" size={16} color={theme['c-font-label']} />
      </Button>
      <Menu ref={menu} menus={menus} onPress={({ action }) => {
        if (action === 'share') void shareDownloadedFile(id)
        else void openDownloadedFile(id)
      }} />
    </>
  )
}

const styles = StyleSheet.create({
  button: { width: 36, height: 44, justifyContent: 'center', alignItems: 'center' },
})
