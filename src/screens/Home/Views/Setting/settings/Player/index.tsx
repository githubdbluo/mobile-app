import { memo } from 'react'

import Section from '../../components/Section'
import IsSavePlayTime from './IsSavePlayTime'
import PlayHighQuality from './PlayHighQuality'
import IsHandleAudioFocus from './IsHandleAudioFocus'
import IsAutoResumeAfterInterrupt from './IsAutoResumeAfterInterrupt'
import IsDuckOnTransientDuck from './IsDuckOnTransientDuck'
import IsEnableAudioOffload from './IsEnableAudioOffload'
import IsAutoCleanPlayedList from './IsAutoCleanPlayedList'
import IsShowBluetoothLyric from './IsShowBluetoothLyric'
import IsShowBluetoothFullLyric from './IsShowBluetoothFullLyric'
import IsShowNotificationLyric from './IsShowNotificationLyric'
import IsShowNotificationImage from './IsShowNotificationImage'
import IsShowLyricTranslation from './IsShowLyricTranslation'
import IsShowLyricRoma from './IsShowLyricRoma'
import IsS2T from './IsS2T'
import MaxCache from './MaxCache'
import { useI18n } from '@/lang'


export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_player')} labels={[
      ['setting_player_save_play_time'],
      ['setting_play_auto_clean_played_list_tip', 'setting_play_auto_clean_played_list'],
      ['setting_play_handle_audio_focus_tip', 'setting_play_handle_audio_focus'],
      ['setting_play_handle_audio_focus_tip', 'setting_play_auto_resume_after_interrupt'],
      ['setting_play_handle_audio_focus_tip', 'setting_play_duck_on_transient'],
      ['setting_play_handle_audio_focus_tip', 'setting_play_audio_offload_tip', 'setting_play_audio_offload'],
      ['setting_play_show_bluetooth_lyric'],
      ['setting_play_show_bluetooth_full_lyric'],
      ['setting_play_show_notification_lyric', 'setting_play_show_notification_lyric_tip'],
      ['setting_play_show_notification_image'],
      ['setting_play_show_translation'],
      ['setting_play_show_roma'],
      ['setting_play_s2t'],
      ['setting_play_cache_size_save_tip', 'setting_play_cache_size', 'setting_play_cache_size_no_cache'],
      ['setting_play_play_quality'],
    ]}>
      <IsSavePlayTime />
      <IsAutoCleanPlayedList />
      <IsHandleAudioFocus />
      <IsAutoResumeAfterInterrupt />
      <IsDuckOnTransientDuck />
      <IsEnableAudioOffload />
      <IsShowBluetoothLyric />
      <IsShowBluetoothFullLyric />
      <IsShowNotificationLyric />
      <IsShowNotificationImage />
      <IsShowLyricTranslation />
      <IsShowLyricRoma />
      <IsS2T />
      <MaxCache />
      <PlayHighQuality />
    </Section>
  )
})
