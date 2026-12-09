import { memo } from 'react'

import Theme from '../Theme'
import Section from '../../components/Section'
import Language from './Language'
import FontSize from './FontSize'
import ShareType from './ShareType'
import IsStartupAutoPlay from './IsStartupAutoPlay'
import IsStartupPushPlayDetailScreen from './IsStartupPushPlayDetailScreen'
import IsAutoHidePlayBar from './IsAutoHidePlayBar'
import IsHomePageScroll from './IsHomePageScroll'
import IsAllowProgressBarSeek from './IsAllowProgressBarSeek'
import IsEnableDebugLog from './IsEnableDebugLog'
import IsUseSystemFileSelector from './IsUseSystemFileSelector'
import IsAlwaysKeepStatusbarHeight from './IsAlwaysKeepStatusbarHeight'
import IsShowBackBtn from './IsShowBackBtn'
import DrawerLayoutPosition from './DrawerLayoutPosition'
import { useI18n } from '@/lang/i18n'

export default memo(() => {
  const t = useI18n()


  return (
    <Section title={t('setting_basic')} labels={[
      ['setting_basic_startup_auto_play'],
      ['setting_basic_startup_push_play_detail_screen'],
      ['setting_basic_show_back_btn'],
      ['setting_basic_auto_hide_play_bar'],
      ['setting_basic_home_page_scroll'],
      ['setting_basic_allow_progress_bar_seek'],
      ['setting_basic_enable_debug_log'],
      ['setting_basic_use_system_file_selector', 'setting_basic_use_system_file_selector_tip'],
      ['setting_basic_always_keep_statusbar_height', 'setting_basic_always_keep_statusbar_height_tip'],
      ['setting_basic_theme_auto_theme', 'setting_basic_theme_dynamic_bg', 'setting_basic_theme_font_shadow', 'setting_basic_theme_hide_bg_dark', 'setting_basic_theme_more_btn_show', 'setting_basic_theme'],
      ['setting_basic_drawer_layout_position'],
      ['setting_basic_lang'],
      ['setting_basic_font_size_preview', 'setting_basic_font_size'],
      ['setting_basic_share_type_system', 'setting_basic_share_type_clipboard', 'setting_basic_share_type'],
    ]}>
      <IsStartupAutoPlay />
      <IsStartupPushPlayDetailScreen />
      <IsShowBackBtn />
      <IsAutoHidePlayBar />
      <IsHomePageScroll />
      <IsAllowProgressBarSeek />
      <IsEnableDebugLog />
      <IsUseSystemFileSelector />
      <IsAlwaysKeepStatusbarHeight />
      <Theme />
      <DrawerLayoutPosition />
      <Language />
      <FontSize />
      <ShareType />
    </Section>
  )
})
