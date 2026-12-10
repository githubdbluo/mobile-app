import { memo, useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import Image from '@/components/common/Image'
import { readPic } from '@/utils/localMediaMetadata'

export default memo(({ url, file, size = 52 }: { url?: string | null, file?: string, size?: number }) => {
  const [embedded, setEmbedded] = useState<{ file: string, url: string }>()
  const artwork = url === '' ? undefined : url
  useEffect(() => {
    if (artwork != null || !file) return
    let active = true
    void readPic(file).then(pic => {
      if (active && pic) setEmbedded({ file, url: pic })
    }).catch(() => {})
    return () => { active = false }
  }, [file, artwork])

  return <Image url={artwork ?? (embedded?.file === file ? embedded?.url : undefined)} style={[styles.cover, { width: size, height: size }]} />
})

const styles = StyleSheet.create({ cover: { borderRadius: 8 } })
