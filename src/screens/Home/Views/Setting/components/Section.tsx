import { Children, createContext, useContext } from 'react'
import { useI18n } from '@/lang'
import { View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'


export const SettingsFilter = createContext('')

type Label = Parameters<ReturnType<typeof useI18n>>[0]

interface Props {
  labels?: Label[][]
  title: string
  children: React.ReactNode | React.ReactNode[]
}

export default ({ title, children, labels }: Props) => {
  const theme = useTheme()
  const t = useI18n()
  const query = useContext(SettingsFilter)
  const shown = !query || title.toLocaleLowerCase().includes(query)
    ? children
    : Children.toArray(children).filter((_child, index) => labels?.[index]?.some(label => t(label).toLocaleLowerCase().includes(query)))
  if (Array.isArray(shown) && !shown.length) return null

  return (
    <View style={styles.container}>
      <Text style={{ ...styles.title, borderLeftColor: theme['c-primary'] }} size={16} >{title}</Text>
      <View>
        {shown}
      </View>
    </View>
  )
}


const styles = createStyle({
  container: {
    // paddingLeft: 10,
    // backgroundColor: 'rgba(0,0,0,0.2)',
  },
  title: {
    borderLeftWidth: 5,
    paddingLeft: 12,
    marginBottom: 10,
    // lineHeight: 16,
  },
})
