import { memo } from 'react'

import Section from '../../components/Section'
import IsShowLyric from './IsShowLyric'
import IsLockLyric from './IsLockLyric'
import IsShowToggleAnima from './IsShowToggleAnima'
import IsSingleLine from './IsSingleLine'
import TextSize from './TextSize'
import ViewWidth from './ViewWidth'
import MaxLineNum from './MaxLineNum'
import TextOpacity from './TextOpacity'
import TextPositionX from './TextPositionX'
import TextPositionY from './TextPositionY'
import { useI18n } from '@/lang'
import Theme from './Theme'
// import { useTranslation } from '@/plugins/i18n'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_lyric_desktop')} labels={[
      ['setting_lyric_desktop_enable'],
      ['setting_lyric_desktop_lock'],
      ['setting_lyric_desktop_toggle_anima'],
      ['setting_lyric_desktop_single_line'],
      ['setting_lyric_desktop_theme'],
      ['setting_lyric_desktop_text_size'],
      ['setting_lyric_desktop_view_width'],
      ['setting_lyric_desktop_maxlineNum'],
      ['setting_lyric_desktop_text_opacity'],
      ['setting_lyric_desktop_text_x'],
      ['setting_lyric_desktop_text_y'],
    ]}>
      <IsShowLyric />
      <IsLockLyric />
      <IsShowToggleAnima />
      <IsSingleLine />
      <Theme />
      <TextSize />
      <ViewWidth />
      <MaxLineNum />
      <TextOpacity />
      <TextPositionX />
      <TextPositionY />
    </Section>
  )
})
