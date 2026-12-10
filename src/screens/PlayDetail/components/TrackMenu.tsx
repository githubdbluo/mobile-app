import { useRef } from 'react'
import { StyleSheet } from 'react-native'
import Button, { type BtnType } from '@/components/common/Button'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import { toggleDesktopLyricLock } from '@/core/desktopLyric'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { Icon } from '@/components/common/Icon'
import Menu, { type MenuType } from '@/components/common/Menu'
import QualitySelect, { type QualitySelectType } from '@/components/OnlineList/QualitySelect'
import { handleShare, handleShowMusicSourceDetail } from '@/components/OnlineList/listAction'
import { startDownload } from '@/core/downloadManager'
import { useI18n } from '@/lang'
import { usePlayMusicInfo } from '@/store/player/hook'
import { shareMusic } from '@/utils/tools'
import settingState from '@/store/setting/state'
import { useTheme } from '@/store/theme/hook'
import PlayListModal, { type PlayListModalType } from './PlayListModal'

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const anchor = useRef<BtnType>(null)
  const menu = useRef<MenuType>(null)
  const quality = useRef<QualitySelectType>(null)
  const lyrics = useRef<DesktopLyricEnableType>(null)
  const lyricEnabled = useSettingValue('desktopLyric.enable')
  const lyricLocked = useSettingValue('desktopLyric.isLock')
  const playlist = useRef<PlayListModalType>(null)
  const { musicInfo: item } = usePlayMusicInfo()
  const music = item && ('progress' in item ? item.metadata.musicInfo : item)
  const online = music?.source === 'local' ? null : music
  const menus = [
    { action: 'download', label: t('list_action_download'), disabled: !online },
    { action: 'share', label: t('dl_share_title'), disabled: !music },
    { action: 'detail', label: t('music_source_detail'), disabled: !online },
    { action: 'queue', label: t('player_queue_label') },
    { action: 'lyrics', label: t(lyricEnabled ? 'player_hide_desktop_lyrics' : 'player_show_desktop_lyrics') },
    ...(lyricEnabled ? [{ action: 'lyricLock', label: t(lyricLocked ? 'player_unlock_desktop_lyrics' : 'setting_lyric_desktop_lock') }] : []),
  ] as const

  const show = () => {
    anchor.current?.measure((_x, _y, w, h, x, y) => {
      menu.current?.show({ x, y, w, h }, { width: 130 })
    })
  }

  return (
    <>
      <Button ref={anchor} style={styles.button} accessibilityLabel={t('player_more_label')} onPress={show}>
        <Icon name="dots-vertical" size={21} color={theme['c-font-label']} />
      </Button>
      <Menu ref={menu} menus={menus} onPress={({ action }) => {
        requestAnimationFrame(() => {
          if (action === 'queue') playlist.current?.setVisible(true)
          if (action === 'lyrics') lyrics.current?.setEnabled(!lyricEnabled)
          if (action === 'lyricLock') {
            const isLock = !lyricLocked
            void toggleDesktopLyricLock(isLock).then(() => { updateSetting({ 'desktopLyric.isLock': isLock }) }).catch(() => {})
          }
          if (action === 'share' && music?.source === 'local') {
            shareMusic(settingState.setting['common.shareType'], settingState.setting['download.fileName'], music)
          }
          if (!online) return
          if (action === 'download') quality.current?.show(online)
          if (action === 'share') handleShare(online)
          if (action === 'detail') void handleShowMusicSourceDetail(online)
        })
      }} />
      <QualitySelect ref={quality} onConfirm={(song, bitrate) => { void startDownload(song, bitrate) }} />
      <PlayListModal ref={playlist} />
      <DesktopLyricEnable ref={lyrics} />
    </>
  )
}

const styles = StyleSheet.create({
  button: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
})
