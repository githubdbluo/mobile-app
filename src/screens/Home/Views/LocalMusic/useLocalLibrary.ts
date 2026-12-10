import { createContext, createElement, useContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSettingValue } from '@/store/setting/hook'
import { downloadedMusicPath, existsFile, externalStorageDirectoryPath, privateDownloadedMusicPath, type FileType } from '@/utils/fs'
import { readMetadata, scanAudioFiles } from '@/utils/localMediaMetadata'
import { buildLocalMusicInfo, buildLocalMusicInfoByFilePath } from '../Mylist/MyList/listAction'

export const localPathKey = (path: string) => {
  const doc = path.match(/^content:\/\/com\.android\.externalstorage\.documents\/(?:.*\/)?document\/([^/]+)$/)?.[1]
  if (!doc) return path.replace(/^\/(?:sdcard|storage\/self\/primary)(?=\/)/, externalStorageDirectoryPath)
  try {
    const id = decodeURIComponent(doc)
    return id.startsWith('primary:') ? externalStorageDirectoryPath + '/' + id.slice(8) : path
  } catch {
    return path
  }
}

let metadataCache = new Map<string, { modified: number, track: LX.Music.MusicInfoLocal }>()

const parseFolders = (value: string): string[] => {
  try {
    const paths: unknown = JSON.parse(value)
    return Array.isArray(paths) ? [...new Set(paths.filter((path): path is string => typeof path == 'string' && !!path))] : []
  } catch {
    return []
  }
}

const useScan = () => {
  const configuredDownloadPath = useSettingValue('download.dir')
  const savedFolders = useSettingValue('localMusic.paths')
  const selectedFolders = useMemo(() => parseFolders(savedFolders), [savedFolders])
  const [tracks, setTracks] = useState<LX.Music.MusicInfoLocal[]>([])
  const [failedPaths, setFailedPaths] = useState<string[]>([])
  const [scanning, setScanning] = useState(false)
  const scanId = useRef(0)
  const downloadFolders = useMemo(() => configuredDownloadPath
    ? [configuredDownloadPath, privateDownloadedMusicPath]
    : [downloadedMusicPath, privateDownloadedMusicPath], [configuredDownloadPath])
  const invalidateScan = useCallback(() => { scanId.current++ }, [])

  const refresh = useCallback(async(force = false) => {
    const id = ++scanId.current
    const current = () => id == scanId.current
    setScanning(true)
    try {
      const files = new Map<string, FileType>()
      const errors: string[] = []
      for (const folder of new Set([...downloadFolders, ...selectedFolders])) {
        if (!current()) return
        try {
          if (downloadFolders.includes(folder) && !await existsFile(folder)) continue
          for (const file of await scanAudioFiles(folder, true)) files.set(localPathKey(file.path), file)
        } catch {
          if (selectedFolders.includes(folder)) errors.push(folder)
        }
      }

      const library = [...files.values()].sort((a, b) => a.name.localeCompare(b.name))
      const cache = new Map<string, { modified: number, track: LX.Music.MusicInfoLocal }>()
      const result: LX.Music.MusicInfoLocal[] = []
      for (let index = 0; index < library.length; index += 8) {
        if (!current()) return
        const batch = await Promise.all(library.slice(index, index + 8).map(async(file) => {
          const cached = metadataCache.get(file.path)
          if (!force && file.lastModified > 0 && cached?.modified == file.lastModified) {
            cache.set(file.path, cached)
            return cached.track
          }
          const metadata = await readMetadata(file.path).catch(() => null)
          const fallback = buildLocalMusicInfoByFilePath(file)
          if (!metadata) return fallback
          const track = buildLocalMusicInfo(file.path, { ...metadata, name: metadata.name || fallback.name, singer: metadata.singer || (metadata.name ? '' : fallback.singer) })
          cache.set(file.path, { modified: file.lastModified, track })
          return track
        }))
        result.push(...batch)
      }
      if (!current()) return
      metadataCache = cache
      setTracks(result)
      setFailedPaths(errors)
    } finally {
      if (current()) setScanning(false)
    }
  }, [downloadFolders, selectedFolders])

  useEffect(() => {
    void refresh()
    return invalidateScan
  }, [invalidateScan, refresh])

  return { tracks, selectedFolders, downloadFolders, failedPaths, scanning, refresh }
}

const LocalLibrary = createContext<ReturnType<typeof useScan> | null>(null)

export const LocalLibraryProvider = ({ children }: { children: ReactNode }) =>
  createElement(LocalLibrary.Provider, { value: useScan() }, children)

export const useLocalLibrary = (): ReturnType<typeof useScan> => {
  const library = useContext(LocalLibrary)
  if (!library) throw new Error('Missing local music library')
  return library
}
