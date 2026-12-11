import { useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useColorScheme, View } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { getData, saveData } from '@/plugins/storage'
import { verifyDeveloperName } from '@/core/launchVerification'

const SCREEN = 'LaunchVerification'
const VERIFIED_KEY = 'launch_verification_v1'
const question = '请填写开发者的名字（三个字）'

function LaunchVerification({ onVerified }: { onVerified: () => void }) {
  const answer = useRef('')
  const [hasAnswer, setHasAnswer] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const checking = useRef(false)
  const dark = useColorScheme() === 'dark'
  const foreground = dark ? '#F2F6F4' : '#162C23'
  const background = dark ? '#14201B' : '#F4F8F5'
  const border = dark ? '#587166' : '#8EA89B'
  const disabled = busy || !hasAnswer

  const submit = async() => {
    if (checking.current || !answer.current.trim()) return
    checking.current = true
    setBusy(true)
    setError('')
    try {
      if (!await verifyDeveloperName(answer.current)) {
        setError('答案不正确，请重试。')
        return
      }
      await saveData(VERIFIED_KEY, true)
      onVerified()
    } catch {
      setError('验证失败，请重试。')
    } finally {
      checking.current = false
      setBusy(false)
    }
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { backgroundColor: background }]}>
      <View style={styles.form}>
        <Text accessibilityRole="header" style={[styles.question, { color: foreground }]}>{question}</Text>
        <TextInput
          accessibilityLabel={question}
          style={[styles.input, { color: foreground, borderColor: border }]}
          onChangeText={text => {
            answer.current = text
            setHasAnswer(!!text.trim())
            setError('')
          }}
          maxLength={12}
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={() => { void submit() }}
        />
        {error ? <Text accessibilityLiveRegion="polite" style={[styles.error, { color: dark ? '#FFB4AB' : '#A62623' }]}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled, busy }}
          disabled={disabled}
          onPress={() => { void submit() }}
          style={[styles.button, disabled && styles.disabled]}
        >
          <Text style={styles.label}>{busy ? '正在验证…' : '验证'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  )
}

let verification: Promise<void> | undefined

export const ensureLaunchVerification = async() => {
  verification ??= (async() => {
    if ((await getData<boolean>(VERIFIED_KEY)) === true) return

    await new Promise<void>((resolve, reject) => {
      Navigation.registerComponent(SCREEN, () => () => <LaunchVerification onVerified={resolve} />)
      void Navigation.setRoot({
        root: {
          component: {
            name: SCREEN,
            options: { topBar: { visible: false }, statusBar: { drawBehind: false } },
          },
        },
      }).catch(reject)
    })
  })()
  return verification
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  form: { width: '100%', maxWidth: 380, gap: 16 },
  question: { fontSize: 22, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 10, minHeight: 52, paddingHorizontal: 14, fontSize: 18 },
  error: { fontSize: 14 },
  button: { backgroundColor: '#24664F', borderRadius: 10, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  disabled: { opacity: 0.55 },
  label: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
})
