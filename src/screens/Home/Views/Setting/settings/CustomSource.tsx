import { memo, useState } from 'react'
import { ScrollView, View } from 'react-native'

import Section from '../components/Section'
import Source from './Basic/Source'
import SourceName from './Basic/SourceName'
import { useI18n } from '@/lang'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import Health from './Health'

// 自定义音源：首页直接展开（不做二级分组）
export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const [showHealth, setShowHealth] = useState(false)

  if (showHealth) {
    return (
      <View style={{ flex: 1 }}>
        <Button style={{ padding: 12 }} onPress={() => { setShowHealth(false) }}>
          <Text color={theme['c-primary-font']}>{t('nav_source')} › {t('nav_health')}</Text>
        </Button>
        <Health />
      </View>
    )
  }

  return (
    <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps={'always'}>
      <Section title={t('setting_custom_source')}>
        <Source />
        <SourceName />
        <Button style={{ padding: 14 }} onPress={() => { setShowHealth(true) }}>
          <Text color={theme['c-primary-font']}>{t('nav_health')} ›</Text>
        </Button>
      </Section>
    </ScrollView>
  )
})
