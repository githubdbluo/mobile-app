import { forwardRef, useImperativeHandle, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Button from '@/components/common/Button'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export type SelectMode = 'single' | 'range'
export interface MultipleModeBarType {
  show: () => void
  setVisibleBar: (visible: boolean) => void
  setIsSelectAll: (isAll: boolean) => void
  setSwitchMode: (mode: SelectMode) => void
  exitSelectMode: () => void
}
export interface BatchAction {
  action: string
  label: string
  run: () => void
  disabled?: boolean
}
interface Props {
  onSwitchMode: (mode: SelectMode) => void
  onSelectAll: (isAll: boolean) => void
  onExitSelectMode: () => void
  actions: BatchAction[]
}

export default forwardRef<MultipleModeBarType, Props>(({ onSelectAll, onSwitchMode, onExitSelectMode, actions }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const [visible, setVisible] = useState(true)
  const [mode, setMode] = useState<SelectMode>('single')
  const [all, setAll] = useState(false)

  useImperativeHandle(ref, () => ({
    show() { setOpen(true); setMode('single'); setAll(false) },
    setVisibleBar: setVisible,
    setIsSelectAll: setAll,
    setSwitchMode: setMode,
    exitSelectMode() { setOpen(false); setAll(false) },
  }))

  if (!open || !visible) return null
  return (
    <View style={[styles.bar, { backgroundColor: theme['c-content-background'], borderBottomColor: theme['c-border-background'] }]}>
      {(['single', 'range'] as const).map(id => (
        <Button key={id} style={[styles.button, id === mode && { backgroundColor: theme['c-button-background'] }]} onPress={() => { onSwitchMode(id) }}>
          <Text size={13} color={theme['c-button-font']}>{t(id === 'single' ? 'list_select_single' : 'list_select_range')}</Text>
        </Button>
      ))}
      <Button style={styles.button} onPress={() => { setAll(!all); onSelectAll(!all) }}>
        <Text size={13} color={theme['c-button-font']}>{t(all ? 'list_select_unall' : 'list_select_all')}</Text>
      </Button>
      <Button style={styles.button} onPress={onExitSelectMode}>
        <Text size={13} color={theme['c-button-font']}>{t('list_select_cancel')}</Text>
      </Button>
      <View style={styles.spacer} />
      <DorpDownMenu menus={actions} onPress={item => { item.run() }} btnStyle={styles.operations} fontSize={13}>
        <Text size={13} color={theme['c-primary-font']}>{t('list_batch_actions')}</Text>
      </DorpDownMenu>
    </View>
  )
})

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', minHeight: 42, alignItems: 'stretch', borderBottomWidth: StyleSheet.hairlineWidth },
  button: { paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  spacer: { flex: 1 },
  operations: { minWidth: 99, paddingLeft: 8 },
})
