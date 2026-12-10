import { httpFetch } from '@/utils/request'
import { homepage } from '../../package.json'
import { downloadFile, downloadDirectoryPath, readDir, hash, stat, stopDownload, temporaryDirectoryPath, unlink } from '@/utils/fs'
import { getSupportedAbis, installApk } from '@/utils/nativeModules/utils'
import { APP_PROVIDER_NAME } from '@/config/constant'

const abis = [
  'arm64-v8a',
  'armeabi-v7a',
  'x86_64',
  'x86',
  'universal',
]

const repository = homepage.split('github.com/')[1].split('#')[0]
const releasesUrl = `https://api.github.com/repos/${repository}/releases/latest`
let releaseAssets = []

export const getVersionInfo = async() => {
  const { statusCode, body } = await httpFetch(releasesUrl, {
    timeout: 8000,
    headers: { Accept: 'application/vnd.github+json' },
  }).promise
  if (statusCode === 404) {
    releaseAssets = []
    return { version: process.versions.app, desc: '', history: [] }
  }
  const version = /^v?(\d+\.\d+\.\d+(?:-b\d+)?)$/.exec(body?.tag_name)?.[1]
  if (statusCode !== 200 || !version) throw new Error(`Invalid release response: ${statusCode}`)
  const releasePath = `https://github.com/${repository}/releases/download/${body.tag_name}/`
  releaseAssets = (body.assets ?? []).filter(asset =>
    !asset.name.includes('debug') && /^[\w.-]+\.apk$/i.test(asset.name) &&
    asset.browser_download_url === releasePath + asset.name && asset.size > 0,
  )
  if (!releaseAssets.length) return { version: process.versions.app, desc: '', history: [] }
  return { version, desc: body.body ?? '', history: [] }
}

const getApkAsset = async() => {
  const supportedAbis = await getSupportedAbis()
  for (const abi of abis) {
    if (abi !== 'universal' && !supportedAbis.includes(abi)) continue
    const asset = releaseAssets.find(asset => asset.name.endsWith(`-${abi}.apk`))
    if (asset) return asset
  }
  return releaseAssets.find(asset => !abis.some(abi => asset.name.endsWith(`-${abi}.apk`)))
}

let downloadJobId = null
const noop = () => {}
let apkSavePath

const cleanupOldApk = async(dir, keepFileName) => {
  try {
    const files = await readDir(dir)
    for (const f of files) {
      if (f.isFile && /^lx-music-mobile-v[\d.b-]+\.apk$/i.test(f.name) && f.name != keepFileName) {
        await unlink(f.path).catch(() => {})
      }
    }
  } catch (err) {
    console.log('cleanupOldApk failed:', err)
  }
}

export const downloadNewVersion = async(version, onDownload = noop) => {
  const asset = await getApkAsset()
  if (!asset) throw new Error('No APK available for this device')
  const { browser_download_url: url, size } = asset
  const apkFileName = `lx-music-mobile-v${version}.apk`
  // 优先保存到系统公共下载目录（用户可见）；失败自动回退应用缓存目录
  const savePaths = [
    `${downloadDirectoryPath}/${apkFileName}`,
    `${temporaryDirectoryPath}/${apkFileName}`,
  ]
  // 下载前清理公共目录与缓存目录的旧包
  cleanupOldApk(downloadDirectoryPath, apkFileName).catch(() => {})
  cleanupOldApk(temporaryDirectoryPath, apkFileName).catch(() => {})
  let lastErr = null

  for (const savePath of savePaths) {
    if (downloadJobId) stopDownload(downloadJobId)
    const { jobId, promise } = downloadFile(url, savePath, {
      progressInterval: 500,
      connectionTimeout: 20000,
      readTimeout: 30000,
      begin({ contentLength }) {
        onDownload(contentLength, 0)
      },
      progress({ contentLength, bytesWritten }) {
        onDownload(contentLength, bytesWritten)
      },
    })
    downloadJobId = jobId
    try {
      const result = await promise
      if (result.statusCode !== 200) throw new Error(`APK download returned ${result.statusCode}`)
      // eslint-disable-next-line require-atomic-updates -- 模块级当前下载任务句柄，后续 await 不依赖该值
      downloadJobId = null
      const fileStat = await stat(savePath)
      if (fileStat.size !== size) throw new Error(`APK file size mismatch: ${fileStat.size} / ${size}`)
      if (/^sha256:[a-f0-9]{64}$/.test(asset.digest) && await hash(savePath, 'sha256') !== asset.digest.slice(7)) {
        throw new Error('APK checksum mismatch')
      }
      apkSavePath = savePath
      return updateApp()
    } catch (err) {
      console.log('downloadNewVersion failed:', savePath, url, err)
      lastErr = err
    }
  }
  // eslint-disable-next-line require-atomic-updates -- 循环结束后统一复位模块级句柄
  downloadJobId = null
  throw lastErr || new Error('apk download failed')
}

export const updateApp = async() => {
  if (!apkSavePath) throw new Error('apk Save Path is null')
  await installApk(apkSavePath, APP_PROVIDER_NAME)
}
