
import { isLocalArtwork, resolveLocalCover, shareLocalCover } from './localCover'
import { Buffer } from 'buffer'
import { saveMusicUrl } from '@/utils/data'
import { updateListMusics } from '@/core/list'
import {
  buildLyricInfo,
  existTimeExp,
  getOnlineOtherSourceLyricInfo,
  getOnlineOtherSourceMusicUrl,
  getOnlineOtherSourceMusicUrlByLocal,
  getOtherSource,
} from './utils'
import { getLocalFilePath } from '@/utils/music'
import { readLyric } from '@/utils/localMediaMetadata'
import { existsFile, stat } from '@/utils/fs'
import { getData, saveData } from '@/plugins/storage'
import { findLocalLyricCandidates, withCoverTimeout } from './coverSearch'

const getOtherSourceByLocal = async<T>(musicInfo: LX.Music.MusicInfoLocal, handler: (infos: LX.Music.MusicInfoOnline[]) => Promise<T>) => {
  let result: LX.Music.MusicInfoOnline[] = []
  result = await getOtherSource(musicInfo)
  if (result.length) try { return await handler(result) } catch {}
  if (musicInfo.name.includes('-')) {
    // A02-018：原来 `const [name, singer] = split('-')` —— 「A-B-C」这种名字第三段被直接丢弃
    // （歌手名或版本后缀丢失）。改成首个 '-' 之前为歌名，其余整体作歌手。
    const parts = musicInfo.name.split('-').map(val => val.trim())
    const name = parts[0]
    const singer = parts.slice(1).join('-')
    result = await getOtherSource({
      ...musicInfo,
      name,
      singer,
    }, true)
    if (result.length) try { return await handler(result) } catch {}
    result = await getOtherSource({
      ...musicInfo,
      name: singer,
      singer: name,
    }, true)
    if (result.length) try { return await handler(result) } catch {}
  }
  let fileName = (await stat(musicInfo.meta.filePath).catch(() => ({ name: null }))).name ?? musicInfo.meta.filePath.split(/\/|\\/).at(-1)
  if (fileName) {
    fileName = fileName.substring(0, fileName.lastIndexOf('.'))
    if (fileName != musicInfo.name) {
      if (fileName.includes('-')) {
        const [name, singer] = fileName.split('-').map(val => val.trim())
        result = await getOtherSource({
          ...musicInfo,
          name,
          singer,
        }, true)
        if (result.length) try { return await handler(result) } catch {}
        result = await getOtherSource({
          ...musicInfo,
          name: singer,
          singer: name,
        }, true)
      } else {
        result = await getOtherSource({
          ...musicInfo,
          name: fileName,
          singer: '',
        }, true)
      }
      if (result.length) try { return await handler(result) } catch {}
    }
  }

  throw new Error('source not found')
}

export const getMusicUrl = async({ musicInfo, isRefresh, allowToggleSource = true, onToggleSource = () => {} }: {
  musicInfo: LX.Music.MusicInfoLocal
  isRefresh: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
  allowToggleSource?: boolean
}): Promise<string> => {
  if (!isRefresh) {
    const path = await getLocalFilePath(musicInfo)
    // console.log(path)
    if (path) return path
  }

  try {
    return await getOnlineOtherSourceMusicUrlByLocal(musicInfo, isRefresh).then(({ url, quality, isFromCache }) => {
      if (!isFromCache) void saveMusicUrl(musicInfo, quality, url)
      return url
    })
  } catch {}

  if (!allowToggleSource) throw new Error('failed')

  onToggleSource()
  return getOtherSourceByLocal(musicInfo, async(otherSource) => {
    return getOnlineOtherSourceMusicUrl({ musicInfos: [...otherSource], onToggleSource, isRefresh }).then(({ url, quality: targetQuality, musicInfo: targetMusicInfo, isFromCache }) => {
      // saveLyric(musicInfo, data.lyricInfo)
      if (!isFromCache) void saveMusicUrl(targetMusicInfo, targetQuality, url)

      // TODO: save url ?
      return url
    })
  })
}

export const getPicUrl = async({ musicInfo, listId, isRefresh, skipFilePic, onToggleSource = () => {} }: {
  musicInfo: LX.Music.MusicInfoLocal
  listId?: string | null
  isRefresh: boolean
  skipFilePic?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<string> => {
  const original = musicInfo.meta.picUrl
  const exists = !!original && isLocalArtwork(original) && await existsFile(original).catch(() => false)
  if (!isRefresh && !skipFilePic && original && exists) {
    shareLocalCover(musicInfo.meta.filePath, original)
    return original
  }
  onToggleSource()
  const rejected = isRefresh || !exists ? original ?? undefined : undefined
  const url = await resolveLocalCover(musicInfo, rejected, skipFilePic)
  if (url && listId) {
    musicInfo.meta.picUrl = url
    void updateListMusics([{ id: listId, musicInfo }])
  }
  return url
}

export const parseLyric = (lrc: string): LX.Music.LyricInfo => {
  const verifyAwlrc = (lrc: string) => {
    return /(?:^|\s*)\[\d+:\d+(?:\.\d+)]<\d+,\d+>.+$/m.test(lrc)
  }
  const verifylrc = (lrc: string) => {
    return /(?:^|\s*)\[\d+:\d+(?:\.\d+)].+$/m.test(lrc)
  }
  const lrcTags = {
    awlrc: {
      name: 'lxlyric',
      verify: verifyAwlrc,
    },
    lrc: {
      name: 'lyric',
      verify: verifylrc,
    },
    tlrc: {
      name: 'tlyric',
      verify: verifylrc,
    },
    rlrc: {
      name: 'rlyric',
      verify: verifylrc,
    },
  } as const
  const tagRxp = /(?:^|\n\s*)\[awlrc:([^\]]+)]/i
  const lrcRxp = /^(lrc|awlrc|tlrc|rlrc):([^,]+)$/i
  const parse = (content: string) => {
    const lyricInfo: Partial<LX.Music.LyricInfo> = {}
    const lrcs = content.trim().split(',')
    for (const lrc of lrcs) {
      const result = lrcRxp.exec(lrc.trim())
      if (!result) continue
      const target = lrcTags[result[1].toLowerCase() as 'tlrc' | 'rlrc' | 'lrc' | 'awlrc']
      if (!target) continue
      const data = Buffer.from(result[2], 'base64').toString('utf-8').trim()
      if (target.verify(data)) lyricInfo[target.name] = data
    }
    return lyricInfo
  }
  let parsedInfo: Partial<LX.Music.LyricInfo> = {}
  let lyric = lrc.replace(tagRxp, (_: string, p1: string) => {
    parsedInfo = parse(p1)
    return ''
  }).trim()
  return { lyric, ...parsedInfo }
}

const getMusicFileLyric = async(filePath: string) => {
  const lyric = await readLyric(filePath).catch(() => null)
  if (!lyric) return null
  const parsed = parseLyric(lyric)
  if (existTimeExp.test(parsed.lyric)) return parsed
  if (parsed.lxlyric) {
    return { ...parsed, lyric: parsed.lxlyric.replace(/<[-\d]+,\d+>/g, '') }
  }
  return null
}

export const getLyricInfo = async({ musicInfo, isRefresh, skipFileLyric, onToggleSource = () => {} }: {
  musicInfo: LX.Music.MusicInfoLocal
  skipFileLyric?: boolean
  isRefresh: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<LX.Player.LyricInfo> => {
  const cacheKey = 'local_verified_lyric_v1:' + musicInfo.id
  if (!isRefresh && !skipFileLyric) {
    const local = await getMusicFileLyric(musicInfo.meta.filePath)
    if (local) return buildLyricInfo(local)

    const saved = await getData<LX.Music.LyricInfo>(cacheKey)
    if (saved && existTimeExp.test(saved.lyric)) return buildLyricInfo(saved)
  }

  const candidates = await findLocalLyricCandidates(musicInfo)
  if (!candidates.length) return buildLyricInfo({ lyric: '' })
  const response = await withCoverTimeout(getOnlineOtherSourceLyricInfo({
    musicInfos: candidates.map(candidate => candidate.item),
    isRefresh,
    onToggleSource,
  }), 12_000)
  if (!response) return buildLyricInfo({ lyric: '' })
  const exactVersion = candidates.some(candidate => candidate.item.id === response.musicInfo.id &&
    candidate.item.source === response.musicInfo.source && candidate.sameVersion)
  const lyricInfo = {
    lyric: response.lyricInfo.lyric,
    tlyric: response.lyricInfo.tlyric,
    rlyric: response.lyricInfo.rlyric,
    lxlyric: exactVersion ? response.lyricInfo.lxlyric : '',
  }
  void saveData(cacheKey, lyricInfo).catch(() => {})
  return buildLyricInfo(lyricInfo)
}
