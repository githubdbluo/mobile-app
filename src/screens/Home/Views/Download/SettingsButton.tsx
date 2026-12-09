import { useState } from 'react'
import { Modal, ScrollView, StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import Settings from './Settings'

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const [visible, setVisible] = useState(false)
  const close = () => { setVisible(false) }

  return (
    <>
      <Button accessibilityRole="button" accessibilityLabel={t('dl_settings_title')} style={styles.button} onPress={() => { setVisible(true) }}>
        <Icon name="setting" size={20} color={theme['c-font']} />
      </Button>
      <Modal visible={visible} onRequestClose={close} supportedOrientations={['portrait', 'landscape']} animationType="slide">
        <View style={[styles.page, { backgroundColor: theme['c-content-background'] }]}>
          <View style={styles.header}>
            <Button style={styles.button} onPress={close}>
              <Icon name="chevron-left" size={18} color={theme['c-font']} />
            </Button>
            <Text size={18}>{t('dl_settings_title')}</Text>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled"><Settings /></ScrollView>
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 46 },
  button: { paddingHorizontal: 14, alignSelf: 'stretch', justifyContent: 'center' },
})
