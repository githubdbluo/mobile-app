import { memo } from 'react'

import Section from '../../components/Section'
import AddMusicLocationType from './AddMusicLocationType'
import IsClickPlayList from './IsClickPlayList'
import IsShowAlbumName from './IsShowAlbumName'
import IsShowInterval from './IsShowInterval'

import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_list')} labels={[
      ['setting_list_click_action'],
      ['setting_list_show_album_name'],
      ['setting_list_show_interval'],
      ['setting_list_add_music_location_type', 'setting_list_add_music_location_type_top', 'setting_list_add_music_location_type_bottom'],
    ]}>
      <IsClickPlayList />
      <IsShowAlbumName />
      <IsShowInterval />
      <AddMusicLocationType />
    </Section>
  )
})
