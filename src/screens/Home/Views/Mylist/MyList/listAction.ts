import { getLocalTrackLabel } from '@/utils/localTrackLabel'
import { addListMusics, createList, getListMusics, removeUserList, setFetchingListStatus, updateListMusics } from '@/core/list'
import RNFS from 'react-native-fs'
import listState from '@/store/list/state'
import { confirmDialog, handleReadFile, handleSaveFile, showImportTip, toast } from '@/utils/tools'
import syncSourceList from '@/core/syncSourceList'
import { log } from '@/utils/log'
import { filterFileName, filterMusicList, formatPlayTime2, toNewMusicInfo } from '@/utils'
import { handleImportListPart } from '@/screens/Home/Views/Setting/settings/Backup/actions'
import { readMetadata, scanAudioFiles, type MusicMetadataFull } from '@/utils/localMediaMetadata'
import settingState from '@/store/setting/state'
import { downloadedMusicPath, privateDownloadedMusicPath, selectManagedFolder, type FileType } from '@/utils/fs'
import { logger, toLogText } from '@/utils/logger'

export const handleRemove = (listInfo: LX.List.UserListInfo) => {
  void confirmDialog({
    message: global.i18n.t('list_remove_tip', { name: listInfo.name }),
    confirmButtonText: global.i18n.t('list_remove_tip_button'),
  }).then(isRemove => {
    if (!isRemove) return
    void removeUserList([listInfo.id])
  })
}

const readListData = async(path: string) => {
  let configData: any
  try {
    configData = await handleReadFile(path)
  } catch (error: any) {
    log.error(error.stack)
    throw error
  }
  let listData: LX.ConfigFile.MyListInfoPart['data']
  switch (configData.type) {
    case 'playListPart':
      listData = configData.data
      listData.list = filterMusicList(listData.list.map(m => toNewMusicInfo(m)))
      break
    case 'playListPart_v2':
      listData = configData.data
      break
    default:
      showImportTip(configData.type as string)
      return null
  }
  return listData
}

export const handleImport = (path: string, position: number) => {
  toast(global.i18n.t('setting_backup_part_import_list_tip_unzip'))
  void readListData(path).then(async listData => {
    if (listData == null) return
    void handleImportListPart(listData, position)
  }).catch((err) => {
    log.error(err)
    toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
  })
}

const exportList = async(listInfo: LX.List.MyListInfo, path: string) => {
  const data = JSON.parse(JSON.stringify({
    type: 'playListPart_v2',
    data: {
      ...listInfo,
      list: await getListMusics(listInfo.id),
    },
  }))
  try {
    await handleSaveFile(`${path}/lx_list_part_${filterFileName(listInfo.name)}.lxmc`, data)
  } catch (error: any) {
    log.error(error.stack)
  }
}
export const handleExport = (listInfo: LX.List.MyListInfo, path: string) => {
  toast(global.i18n.t('setting_backup_part_export_list_tip_zip'))
  exportList(listInfo, path).then(() => {
    toast(global.i18n.t('setting_backup_part_export_list_tip_success'))
  }).catch((err: any) => {
    log.error(err.message)
    toast(global.i18n.t('setting_backup_part_export_list_tip_failed') + ': ' + (err.message as string))
  })
}

export const handleSync = (listInfo: LX.List.UserListInfo) => {
  void confirmDialog({
    message: global.i18n.t('list_sync_confirm_tip', { name: listInfo.name }),
    confirmButtonText: global.i18n.t('list_remove_tip_button'),
  }).then(isSync => {
    if (!isSync) return
    void syncSourceList(listInfo).then(() => {
      toast(global.i18n.t('list_update_success', { name: listInfo.name }))
    }).catch(() => {
      toast(global.i18n.t('list_update_error', { name: listInfo.name }))
    })
  })
}

export const buildLocalMusicInfoByFilePath = (file: FileType): LX.Music.MusicInfoLocal => {
  const index = file.name.lastIndexOf('.')
  return {
    id: file.path,
    ...getLocalTrackLabel(index > 0 ? file.name.substring(0, index) : file.name),
    source: 'local',
    interval: null,
    meta: {
      albumName: '',
      filePath: file.path,
      songId: file.path,
      picUrl: '',
      ext: index > 0 ? file.name.substring(index + 1) : '',
    },
  }
}
export const buildLocalMusicInfo = (filePath: string, metadata: MusicMetadataFull): LX.Music.MusicInfoLocal => {
  return {
    id: filePath,
    ...getLocalTrackLabel(metadata.name, metadata.singer),
    source: 'local',
    interval: formatPlayTime2(metadata.interval),
    meta: {
      albumName: metadata.albumName,
      filePath,
      songId: filePath,
      picUrl: '',
      ext: metadata.ext,
    },
  }
}
export const handleImportMediaFile = async(listInfo: LX.List.MyListInfo, path: string, recursive = false) => {
  if (listState.fetchingListStatus[listInfo.id]) return
  setFetchingListStatus(listInfo.id, true)
  try {
    const files = await scanAudioFiles(path, recursive)
    if (!files.length) {
      toast(global.i18n.t('list_select_local_file_empty_tip'), 'long')
      return
    }
    const existing = new Set((await getListMusics(listInfo.id)).map(track => track.id))
    const newFiles = files.filter(file => !existing.has(file.path))
    if (newFiles.length) {
      await addListMusics(listInfo.id, newFiles.map(buildLocalMusicInfoByFilePath), settingState.setting['list.addMusicLocationType'])
    }
    for (let index = 0; index < files.length; index += 5) {
      const updates = await Promise.all(files.slice(index, index + 5).map(async(file) => {
        const metadata = await readMetadata(file.path).catch(() => null)
        return metadata ? [{ id: listInfo.id, musicInfo: buildLocalMusicInfo(file.path, metadata) }] : []
      }))
      await updateListMusics(updates.flat())
    }
    toast(global.i18n.t('list_scan_local_result', { found: files.length, added: newFiles.length }), 'long')
  } catch (error) {
    logger.error('MyList', '[importLocalMusic] ' + toLogText(error))
    toast(global.i18n.t('list_import_tip__failed'))
  } finally {
    setFetchingListStatus(listInfo.id, false)
  }
}

// 本地音乐管理（借鉴 MusicFree 本地音乐）：一键扫描下载目录并导入歌单
// 若不存在「本地音乐」歌单则自动创建，之后重复扫描只补新文件
const LOCAL_MUSIC_LIST_ID = 'local_music'
const getLocalMusicListName = () => global.i18n.t('list_local_music')
const importLocalMusicFolder = async(path: string, recursive = false) => {
  if (!listState.userList.some(list => list.id == LOCAL_MUSIC_LIST_ID)) {
    await createList({ id: LOCAL_MUSIC_LIST_ID, name: getLocalMusicListName() })
  }
  const targetList = listState.userList.find(list => list.id == LOCAL_MUSIC_LIST_ID)
  if (targetList) await handleImportMediaFile(targetList, path, recursive)
}

export const handleScanLocalFolder = async() => {
  try {
    const directory = await selectManagedFolder(true)
    if (directory) await importLocalMusicFolder(directory.path, true)
  } catch (error) {
    logger.error('MyList', '[scanLocalFolder] ' + toLogText(error))
    toast(global.i18n.t('toast_scan_local_failed'))
  }
}

export const handleScanDownloadDir = async() => {
  try {
    const dir = settingState.setting['download.dir']
    let found = false
    for (const path of dir ? [dir] : [downloadedMusicPath, privateDownloadedMusicPath]) {
      if (!(await RNFS.exists(path))) continue
      found = true
      await importLocalMusicFolder(path)
    }
    if (!found) toast(global.i18n.t('toast_download_dir_not_exist'))
  } catch (e) {
    logger.error('MyList', '[scanDownloadDir] ' + toLogText(e))
    toast(global.i18n.t('toast_scan_local_failed'))
  }
}
