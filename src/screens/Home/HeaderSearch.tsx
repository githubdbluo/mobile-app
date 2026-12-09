import { createContext, useContext, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Input from '@/components/common/Input'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

const placeholders = {
  local: 'local_music_search',
  history: 'history_search',
  setting: 'settings_search',
} as const

type Page = keyof typeof placeholders
const empty = { local: '', history: '', setting: '' }
const SearchContext = createContext({ queries: empty, setQuery: (_page: Page, _text: string) => {} })

export const HomeSearchProvider = ({ children }: { children: ReactNode }) => {
  const [queries, setQueries] = useState(empty)
  const setQuery = (page: Page, text: string) => { setQueries(current => ({ ...current, [page]: text })) }
  return <SearchContext.Provider value={{ queries, setQuery }}>{children}</SearchContext.Provider>
}

export const useHomeQuery = (page: Page) => useContext(SearchContext).queries[page]

export default ({ page }: { page: Page }) => {
  const t = useI18n()
  const theme = useTheme()
  const { queries, setQuery } = useContext(SearchContext)
  return (
    <View style={[styles.field, { backgroundColor: theme['c-primary-input-background'] }]}>
      <Input placeholder={t(placeholders[page])} value={queries[page]} size={12}
        onChangeText={text => { setQuery(page, text) }} clearBtn />
      {!!queries[page] || <Icon name="search-2" size={14} color={theme['c-font-label']} />}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { width: '44%', maxWidth: 270, flexDirection: 'row', alignItems: 'center', marginRight: 6, paddingHorizontal: 5, borderRadius: 4 },
})
