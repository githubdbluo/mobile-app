import { memo, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import PlayListModal, { type PlayListModalType } from '@/screens/PlayDetail/components/PlayListModal'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import Pic from './components/Pic'
import Title from './components/Title'
import BarProgress from './components/BarProgress'
import ControlBtn from './components/ControlBtn'

export default memo(({ isHome = false }: { isHome?: boolean }) => {
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const t = useI18n()
  const seek = useSettingValue('common.allowProgressBarSeek')
  const autoHide = useSettingValue('common.autoHidePlayBar')
  const playlist = useRef<PlayListModalType>(null)
  if (autoHide && keyboardShown) return null

  return (
    <View style={[styles.container, { backgroundColor: theme['c-content-background'], borderTopColor: theme['c-border-background'] }]}>
      {seek && <BarProgress isHome={isHome} />}
      <View style={styles.bar}>
        <Pic isHome={isHome} size={42} />
        <View style={styles.title}><Title isHome={isHome} /></View>
        <ControlBtn />
        <Button style={styles.button} accessibilityLabel={t('player_queue_label')} onPress={() => { playlist.current?.setVisible(true) }}>
          <Icon name="menu" size={20} color={theme['c-button-font']} />
        </Button>
      </View>
      <PlayListModal ref={playlist} />
    </View>
  )
})

const styles = StyleSheet.create({
  container: { borderTopWidth: StyleSheet.hairlineWidth },
  bar: { minHeight: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 3 },
  title: { flex: 1, minWidth: 0 },
  button: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
})
