import { eapiRequest } from '@/utils/musicSdk/wy/utils'
import txSearch from '@/utils/musicSdk/tx/musicSearch'
import mgSearch from '@/utils/musicSdk/mg/musicSearch'
import kgSearch from '@/utils/musicSdk/kg/musicSearch'
import { httpFetch } from '@/utils/request'
import { decodeName } from '@/utils'

export const ARTIST_SOURCES = ['all', 'wy', 'tx', 'kw', 'kg', 'mg'] as const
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

const searchKw = async(text: string, page: number) => {
  const query = encodeURIComponent(text)
  const response = await httpFetch(
    `https://search.kuwo.cn/r.s?pn=${page - 1}&rn=${PAGE_SIZE}&all=${query}&ft=artist&newsearch=1&itemset=artist_2015&client=kt&cluster=0&rformat=json&encoding=utf8&pcmp4=1&ver=mbox&plat=pc&vipver=MUSIC_9.1.1.2_BCS2&devid=38668888&pcjson=1`,
  ).promise
  const body = response.body as unknown as { TOTAL?: string, abslist?: Array<{ ARTISTID: string, ARTIST: string, PICPATH?: string }> }
  if (!body) throw new Error('KW artist search failed')
  const items: ArtistResult[] = (body.abslist ?? []).map(item => ({
    id: item.ARTISTID,
    name: decodeName(item.ARTIST),
    source: 'kw',
    image: item.PICPATH ? 'https://img4.kuwo.cn/star/starheads/' + item.PICPATH : '',
  }))
  return { items, more: page * PAGE_SIZE < Number(body.TOTAL) }
}

const searchMg = async(text: string, page: number) => {
  const data = await mgSearch.musicSearch(text, page, PAGE_SIZE, true) as unknown as {
    code?: string
    singerResultData?: {
      totalCount?: string
      result?: Array<{ id: string, name: string, singerPicUrl?: Array<{ img?: string }> }>
    }
  }
  if (data?.code !== '000000') throw new Error('MG artist search failed')
  const result = data.singerResultData
  const items: ArtistResult[] = (result?.result ?? []).map(item => ({
    id: item.id, name: item.name, source: 'mg', image: item.singerPicUrl?.[0]?.img ?? '',
  }))
  return { items, more: page * PAGE_SIZE < Number(result?.totalCount) }
}

const searchKg = async(text: string, page: number) => {
  const data = await kgSearch.musicSearch(text, page, PAGE_SIZE) as unknown as {
    status?: number
    data?: {
      lists?: Array<{ Singers?: Array<{ id: number, name: string }> }>
      total?: number
    }
  }
  if (data?.status !== 1) throw new Error('KG artist search failed')
  const songs = data.data?.lists ?? []
  const keyword = text.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
  const items = new Map<string, ArtistResult>()
  for (const song of songs) {
    for (const artist of song.Singers ?? []) {
      const name = decodeName(artist.name)
      const normalized = name.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
      if (!normalized.includes(keyword)) continue
      const id = String(artist.id || name)
      items.set(id, { id, name, source: 'kg', image: '' })
    }
  }
  return { items: [...items.values()], more: items.size > 0 && page * PAGE_SIZE < Number(data.data?.total) }
}

const adapters = { wy: searchWy, tx: searchTx, kw: searchKw, mg: searchMg, kg: searchKg }

export const isArtistSource = (source: string): source is ArtistSource => ARTIST_SOURCES.some(id => id === source)

export const searchArtists = async(text: string, source: ArtistSource, page: number) => {
  const sources = source === 'all' ? ARTIST_SOURCES.slice(1).filter((id): id is ArtistResult['source'] => id !== 'all') : [source]
  const results = await Promise.allSettled(sources.map(async(id) => adapters[id](text, page)))
  const available = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  if (!available.length) throw new Error('Artist search failed')
  return { items: available.flatMap(result => result.items), more: available.some(result => result.more) }
}

export type { ArtistResult }
