import { NativeModules } from 'react-native'
import { temporaryDirectoryPath, readDir, type FileType } from '@/utils/fs'
import { readPic as _readPic } from 'react-native-local-media-metadata'
export {
  type MusicMetadata,
  type MusicMetadataFull,
  readMetadata,
  writeMetadata,
  writePic,
  readLyric,
  writeLyric,
} from 'react-native-local-media-metadata'

const picCachePath = temporaryDirectoryPath + '/local-media-metadata'

export const scanAudioFiles = async(dirPath: string, recursive = false) => {
  const audio = new Map<string, FileType>()
  const folders = new Set([dirPath])
  for (const folder of folders) {
    for (const file of await readDir(folder)) {
      if (file.isDirectory && recursive) folders.add(file.path)
      if (file.isFile && (file.mimeType?.startsWith('audio/') || /\.(mp3|flac|m4a|aac|ogg|opus|wav|wma|ape|aiff?|alac)$/i.test(file.name))) {
        audio.set(file.path, file)
      }
    }
  }
  return [...audio.values()]
}

const fileCoverUri = (cover: string) => cover.startsWith('/')
  ? 'file://' + encodeURI(cover).replace(/#/g, '%23').replace(/\?/g, '%3F')
  : cover

export const readPic = async(filePath: string, fresh = false): Promise<string> => {
  let key = 2166136261
  for (let i = 0; i < filePath.length; i++) key = Math.imul(key ^ filePath.charCodeAt(i), 16777619)
  const folder = picCachePath + '/' + (key >>> 0).toString(16) + (fresh ? '-' + Date.now() : '')
  const path = filePath.startsWith('content:') ? filePath.replace(/#/g, '%23') : filePath
  const embedded = await _readPic(path, folder).catch(() => '')
  if (embedded) return fileCoverUri(embedded)
  const fallback = NativeModules.UtilsModule?.readEmbeddedAudioCover?.(path, folder) as Promise<string> | undefined
  return fileCoverUri(await fallback ?? '')
}

// export interface MusicMetadata {
//   type: 'mp3' | 'flac' | 'ogg' | 'wav'
//   bitrate: string
//   interval: number
//   size: number
//   ext: 'mp3' | 'flac' | 'ogg' | 'wav'
//   albumName: string
//   singer: string
//   name: string
// }
// export const readMetadata = async(filePath: string): Promise<MusicMetadata | null> => {
//   return LocalMediaModule.readMetadata(filePath)
// }

// export const readPic = async(filePath: string): Promise<string> => {
//   return LocalMediaModule.readPic(filePath)
// }

// export const readLyric = async(filePath: string): Promise<string> => {
//   return LocalMediaModule.readLyric(filePath)
// }


