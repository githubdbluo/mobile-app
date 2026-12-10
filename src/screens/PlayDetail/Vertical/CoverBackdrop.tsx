import { useEffect, useState } from 'react'
import { Image, NativeModules, Platform, requireNativeComponent, StyleSheet, View, type ViewProps } from 'react-native'
import { defaultHeaders } from '@/components/common/Image'

const FALLBACK = ['#364653', '#26353E'] as const
const cache = new Map<string, readonly [string, string]>()
const Gradient = Platform.OS === 'android'
  ? requireNativeComponent<ViewProps & { colors: string[] }>('LXCoverGradient')
  : null

const shade = (color: string, amount: number) => '#' + [1, 3, 5].map(index =>
  Math.round(parseInt(color.slice(index, index + 2), 16) * amount).toString(16).padStart(2, '0'),
).join('')

const useCoverColors = (uri?: string) => {
  const [sampled, setSampled] = useState<{ uri: string, colors: readonly [string, string] }>()
  useEffect(() => {
    if (!uri || !NativeModules.UtilsModule?.readCoverColors) return
    const cached = cache.get(uri)
    if (cached) {
      setSampled({ uri, colors: cached })
      return
    }
    let active = true
    const read = NativeModules.UtilsModule.readCoverColors(uri, defaultHeaders['User-Agent']) as Promise<[string, string] | null>
    void read.then(colors => {
      if (!colors) return
      if (cache.size >= 32) cache.delete(cache.keys().next().value!)
      cache.set(uri, colors)
      if (active) setSampled({ uri, colors })
    }).catch(() => {})
    return () => { active = false }
  }, [uri])
  return sampled && sampled.uri === uri ? sampled.colors : FALLBACK
}

export const getCoverUri = (url?: string | number | null) => {
  if (typeof url === 'number') return Image.resolveAssetSource(url).uri
  return url?.startsWith('/') ? 'file://' + url : url ?? undefined
}

export default ({ uri, coverHeight, headerHeight, expanded }: { uri?: string, coverHeight: number, headerHeight: number, expanded: boolean }) => {
  const [top, bottom] = useCoverColors(uri)
  const start = shade(top, 0.56)
  const headerBottom = shade(top, 0.72)
  const seam = shade(bottom, 0.52)
  const lower = shade(bottom, 0.28)
  const fullGradient = expanded || !uri
  const clearSeam = '#00' + seam.slice(1)

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: lower }]} pointerEvents="none">
      {Gradient && <Gradient colors={fullGradient ? [start, seam, lower] : [seam, lower]}
        style={[StyleSheet.absoluteFill, fullGradient ? null : { top: coverHeight }]} />}
      {!expanded && !!uri &&
        <View style={{ top: headerHeight, height: Math.max(0, coverHeight - headerHeight), backgroundColor: start }}>
          <Image style={StyleSheet.absoluteFill} source={{ uri, headers: defaultHeaders }} resizeMode="cover" />
          {Gradient && <>
            <Gradient colors={[headerBottom, '#00' + headerBottom.slice(1)]} style={styles.top} />
            <Gradient colors={[clearSeam, '#66' + seam.slice(1), seam]} style={styles.bottom} />
          </>}
        </View>}
      <View style={[styles.header, { height: headerHeight, backgroundColor: start }]}>
        {Gradient && <Gradient colors={[start, fullGradient ? shade(top, 0.55) : headerBottom]} style={StyleSheet.absoluteFill} />}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, height: '23%' },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '48%' },
})
