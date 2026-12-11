# 洛雪音乐 · Android

洛雪音乐是一个 Android 音乐播放器，由 [luanmuc/mobile-app](https://github.com/luanmuc/mobile-app) 派生。播放器基于 [LX Music Mobile](https://github.com/lyswhut/lx-music-mobile)，本地音乐、播放历史和下载管理的交互也参考了 LX-N。

## 功能

- 搜索歌曲、歌单和歌手。歌曲搜索支持聚合，歌单支持平台切换和链接导入。酷狗歌手结果从歌曲搜索结果中提取。
- 管理收藏和本地音乐，查看播放历史与下载进度。收藏页会统计下载记录和本地文件。
- 支持批量下载、系统分享、打开本地音频及选择扫描目录。
- 竖屏播放页支持跟随封面取色、四行歌词预览和点击展开歌词。播放队列跟随当前播放列表。

正式版内置「豆包定制[聚合音源]」作为默认音源，并附带 MIT 许可的「杰翔聚合音源」作为备用源。用户可在自定义源管理中手动切换。在线播放、下载及评论仍取决于音源和上游接口，项目不托管歌曲文件。

## 安装和开发

项目只维护 Android 版本。公开构建如有发布，可在 [Releases](https://github.com/githubdbluo/lx-music-mobile/releases) 查看。正式版首次打开需要完成启动校验，答案由开发者私下提供。正式版可以与原版及 **洛雪音乐 Debug** 同时安装，应用数据分别保存。手动构建正式包前执行 `npm run source:release` 获取默认音源。

使用项目指定的 Node.js 版本、JDK 17 和 Android SDK。连接已开启 USB 调试的设备后运行：

```sh
npm ci
npm run dev
```

仅构建 Debug APK 时，在 `android` 目录执行 `./gradlew assembleDebug`。Windows 使用 `gradlew.bat assembleDebug`。输出目录是 `android/app/build/outputs/apk/debug/`。日常 Debug 构建可连接 Metro 加载 JavaScript。

## 同步上游

保留 iOS 工程文件和跨平台代码，方便合并上游补丁。Windows 可作为 Android 开发环境使用。维护分支为 `integration/android-polish`，上游仍为 [luanmuc/mobile-app](https://github.com/luanmuc/mobile-app)。

## 许可证

沿用上游的 [许可证](LICENSE)。
