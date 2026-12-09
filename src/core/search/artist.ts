import { eapiRequest } from '@/utils/musicSdk/wy/utils'
import txSearch from '@/utils/musicSdk/tx/musicSearch'

export const ARTIST_SOURCES = ['all', 'wy', 'tx'] as const
export type ArtistSource = typeof ARTIST_SOURCES[number]

interface ArtistResult {
  id: string
  name: string
  image: string
  source: Exclude<ArtistSource, 'all'>
}

const PAGE_SIZE = 20

const searchWy = async(text: string, page: number) => {
  const response = await eapiRequest('/api/cloudsearch/pc', {
    s: text, type: 100, limit: PAGE_SIZE, total: page === 1, offset: (page - 1) * PAGE_SIZE,
  }).promise
  const body = response.body as unknown as {
    code?: number
    result?: {
      artists?: Array<{ id: number, name: string, picUrl?: string, img1v1Url?: string }>
      artistCount?: number
    }
  }
  if (body?.code !== 200) throw new Error('WY artist search failed')
  const artists = body.result?.artists ?? []
  const items: ArtistResult[] = artists.map(artist => ({
    id: String(artist.id), name: artist.name, image: artist.picUrl ?? artist.img1v1Url ?? '', source: 'wy',
  }))
  const count = body.result?.artistCount
  return { items, more: artists.length === PAGE_SIZE && (count == null || page * PAGE_SIZE < count) }
}

const searchTx = async(text: string, page: number) => {
  const data = await txSearch.musicSearch(text, page, PAGE_SIZE, 0, 1)
  const artists = (data?.body?.singer?.list ?? data?.body?.zhida?.list ?? []) as Array<{
    singerID?: number
    singerMID?: string
    singerName?: string
    id?: number
    mid?: string
    name?: string
    singerPic?: string
    pic?: string
  }>
  const items: ArtistResult[] = artists.flatMap(artist => {
    const mid = artist.singerMID ?? artist.mid
    const id = mid ?? artist.singerID ?? artist.id
    const name = artist.singerName ?? artist.name
    if (!id || !name) return []
    const image = artist.singerPic ?? artist.pic ?? (mid ? 'https://y.gtimg.cn/music/photo_new/T001R150x150M000' + mid + '.jpg' : '')
    return [{ id: String(id), name, image, source: 'tx' }]
  })
  return { items, more: artists.length === PAGE_SIZE && (!data?.meta?.sum || page * PAGE_SIZE < data.meta.sum) }
}

export const searchArtists = async(text: string, source: ArtistSource, page: number) => {
  const sources = source === 'all' ? ['wy', 'tx'] as const : [source]
  const results = await Promise.allSettled(sources.map(async(id) => id === 'wy' ? searchWy(text, page) : searchTx(text, page)))
  const available = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  if (!available.length) throw new Error('Artist search failed')
  return { items: available.flatMap(result => result.items), more: available.some(result => result.more) }
}

export type { ArtistResult }
