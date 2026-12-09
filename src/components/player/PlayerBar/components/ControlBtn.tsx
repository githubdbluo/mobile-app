import { StyleSheet } from 'react-native'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import { useIsPlay } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { playNext, togglePlay } from '@/core/player/player'

export default () => {
  const isPlay = useIsPlay()
  const theme = useTheme()
  return (
    <>
      <Button style={styles.button} onPress={togglePlay}>
        <Icon name={isPlay ? 'pause' : 'play'} color={theme['c-button-font']} size={22} />
      </Button>
      <Button style={styles.button} onPress={() => { void playNext() }}>
        <Icon name="nextMusic" color={theme['c-button-font']} size={21} />
      </Button>
    </>
  )
}

const styles = StyleSheet.create({
  button: { width: 40, height: 44, justifyContent: 'center', alignItems: 'center' },
})
