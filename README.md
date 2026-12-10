# Jellyfin for Dopame OS

Jellyfin 为 Dopame OS 提供本地媒体库、元数据、播放与用户管理。应用包面向 Linux x86-64，内含 Jellyfin Server 自包含 .NET 运行时、同版 Jellyfin Web、FFmpeg 和 FFprobe。账号、媒体库和观看进度由 Jellyfin 的 SQLite 数据库管理。

## 上游

- Jellyfin Server `v12.4`（`83d0d0e7`），GPL-2.0。 [源码](https://github.com/jellyfin/jellyfin/tree/v12.4)
- Jellyfin Web `v12.4`（`0a580ce8`），GPL-2.0。使用同版官方 Linux 发行包内已构建的 Web 页面。 [源码](https://github.com/jellyfin/jellyfin-web/tree/v12.4)
- Jellyfin FFmpeg `v8.1.3-2`，Linux x86-64 GPL portable 发行件。 [源码与发行件](https://github.com/jellyfin/jellyfin-ffmpeg/releases/tag/v8.1.3-2)
- Playback Reporting `19.0.0.0`，GPL-3.0。官方插件归档随包提供，可在 Jellyfin 插件页安装。 [源码](https://github.com/jellyfin/jellyfin-plugin-playbackreporting/tree/v19) · [发行件](https://github.com/jellyfin/jellyfin-plugin-playbackreporting/releases/tag/v19)

上游许可证随包保存在 `backend/vendor/jellyfin-runtime/licenses/`。钉住版本的上游源码和构建说明由发行项目提供。 [许可证](licenses/) · [Server 构建](https://github.com/jellyfin/jellyfin/tree/v12.4/deployment) · [Web 构建](https://github.com/jellyfin/jellyfin-web/tree/v12.4) · [FFmpeg 构建](https://github.com/jellyfin/jellyfin-ffmpeg/tree/v8.1.3-2)

## 构建与安装

在 Linux x86-64 使用 `acdev 1.2.3`、Bun 1.4.5、.NET 10 SDK、curl、patch、dpkg-deb 和支持 xz 的 tar。

```sh
bun install --frozen-lockfile
bun test
bun run prepare:runtime
acdev check --platform linux
acdev build
acdev install .acde
```

运行时准备脚本按固定版本与 SHA-256 校验 Jellyfin 发行版、对应源码、FFmpeg、Playback Reporting 和 Linux 运行库。脚本对 v12.4 源码应用 `scripts/jellyfin-12.4-dopame.patch`，替换 Linux 发行版中的直播电视和插件管理程序集。可以用 `JELLYFIN_ARCHIVE_CACHE` 指向已下载归档的目录。安装包自带 .NET 运行时、Linux 加载器以及 FFmpeg、FFprobe 所需的库。构建完成后从 Dopame 应用列表启动 Jellyfin。若 1205 镜像的应用列表尚未显示 Jellyfin，重新登录桌面后打开。使用预构建包时先解压，再用 `acdev install <解压目录>` 安装，并保留解压目录。 [Linux 运行库来源](scripts/jellyfin-linux-libraries.json)

## Dopame 适配

应用后端在前台启动 Jellyfin，通过应用私有 Unix socket 转发 Web 页面、HTTP API、媒体流和 WebSocket。媒体 Range 请求和 Jellyfin 认证由适配层转交上游处理。应用默认关闭 Jellyfin 的网络发现和对外监听。服务器数据位于 Dopame 应用数据目录。

界面沿用 Jellyfin Web 的主题、页面和组件。Dopame 兼容层修正背景遮挡、向导排版、图标、初始化后的导航和数值表单的保存。表单可用鼠标拖选并替换文字，详情标题等页面文字也可拖选。

Dopame 的播放器使用兼容媒体的 Direct Play，例如 H.264 视频加 AAC 音频的 MP4。已在 dopameos-20261209-1-x86_64.qcow2 上验证直放和鼠标拖动。此前的 1205 重发镜像上，应用运行时无法找到 GStreamer 的 qtdemux。应用关闭 HLS 与需要客户端转码播放的请求。随包 FFmpeg 和 FFprobe 供 Jellyfin 扫描和分析媒体。 [运行时问题记录](https://github.com/0x00-Community/acdev/issues/100)

Jellyfin 的下载菜单会将媒体字节流写入用户的 Dopame「下载」目录，并显示保存成功或失败状态。重复下载时自动使用新文件名，不覆盖已有文件。

### 新增功能

#### 按看片时间挑片

从 Jellyfin 侧栏打开「按看片时间挑片」，选择当前账号有权访问的电影库。可选 30、45、60、90 分钟，或输入 1–600 分钟的时长上限。默认只匹配未看过的电影，也可以勾选「包含已看影片」。结果按符合上限的片长从长到短排列，显示上游海报、片名、年份、片长和剩余时间；点击影片卡片进入原版详情页。搜索和结果只使用当前登录账号可见的媒体库。

验证方法：准备一部 58 秒和一部 75 秒的未看电影，另选一部已看电影并扫描入库。普通窗口中选择 1 分钟上限，只应显示 58 秒影片；将 58 秒影片标为已看后重试，应出现空结果，勾选「包含已看影片」后可再次找到它。选择 2 分钟上限时，75 秒影片应排在 58 秒影片前。点击海报应打开对应的原版影片详情页。普通账号只能查询其获准访问的媒体库。

#### 导出媒体库 CSV

从侧栏打开「导出媒体库」，选择当前账号可访问的电影库，点「导出 CSV 到下载文件夹」。CSV 包含片名、类型、年份、时长秒数、视频编码、音频编码及观看状态，使用 UTF-8 BOM 以便表格软件正确识别中文。大量影片按服务器分页读取并流式写入。重复导出会另存编号文件，不覆盖已有导出；中途中断则放弃未完成文件。

验证方法：用只能访问一个电影库的普通账号登录。选择该库导出 CSV，在「下载」文件夹打开文件，检查 UTF-8 BOM、CSV 表头和行数。核对中文片名、时长、编码、观看状态，并确认文件中没有受限库的条目。再次导出同一媒体库，确认生成带编号的新文件且首份文件未被覆盖。导出过程可用键盘 Tab 聚焦、Enter 确认和 Esc 关闭对话框。

#### 媒体库概览

从侧栏打开「媒体库概览」，选择电影库并点「生成媒体库概览」。面板展示影片数量、已知片长之和、当前账号的已看／未看数量，以及上映年代和视频／音频编码分布。编码按影片计数，同一部片的多条同编码轨道只计一次，含不同编码的影片会分别计入对应编码。概览通过当前账号的 Jellyfin 权限读取指定电影库。

验证方法：扫描入库一部 58 秒和一部 75 秒的 H.264/AAC 电影，设置不同上映年代，并将其中一部标记为已看。概览应显示 2 部、总时长约 2 分 13 秒、已看与未看各 1 部，两个年代各 1 部，H.264 和 AAC 各 2 部。切换只获准访问该库的普通账号，确认库下拉框只包含授权库，已看数量使用该账号自己的观看状态。

#### 查找重复影片

从侧栏打开「查找重复影片」，选择电影库并点「检查重复影片」。相同 IMDb、TMDB 或 TVDB 影片 ID 的不同条目会优先列出。部分或全部条目缺少这些 ID 时，片名和年份一致的条目会作为人工核对候选。结果同时显示年份和文件名，可点击打开对应的 Jellyfin 影片详情。该工具只读取媒体库。

验证方法：在同一电影库准备并扫描四条独立记录，分别为一对片名不同却有相同 TMDB ID 的影片，以及一对同名同年但没有外部 ID 的影片。前者应显示「外部影片 ID 一致」，后者应显示「片名和年份相同 · 请人工核对」。再添加两部同名同年但 TMDB ID 不同的影片，确认它们未被同名规则合并。按文件名区分同名候选项并核对详情页，切换到无重复的库确认出现空结果提示。

直播频道可直放允许 `http://acde.local` 跨域读取的兼容 MP4 节目源。对于已识别为 H.264/AAC 且进入 FFmpeg 录制路径的节目，Jellyfin 保存为可直放的 MP4，录像结束后可从「录制」中打开。原有 TS 录像仍受 1205 播放器的格式限制。

在「控制台 → 插件 → 可用」可安装 Playback Reporting。默认官方目录不可达时，Jellyfin 会读取随包目录，插件仍由服务器的正常安装流程校验和加载。其余外部插件依赖各自仓库的网络可达性。Dopame 1205 的 Jellyfin 窗口暂缺 Google Cast 支持。

## 核心功能怎么验

1. 用 Dopame「文件」打开系统的「视频」文件夹，创建一个电影子目录并放入 H.264/AAC MP4。打开 Jellyfin，按首次向导设置管理员和密码，添加电影库，通过路径选择器选择这个子目录。完成后登录并确认首页出现新库。
2. 在管理后台扫描媒体库。打开电影库，确认影片和详情页显示，核对标题、时长与视频编码。可用本地文件名或 NFO 元数据离线核对。
3. 进入影片并播放。进度到约 5 秒时拖到约 35 秒，确认从新位置继续。可在管理员活动会话中核对播放方式为 Direct Play。
4. 创建第二个测试库并放入不同影片。在「控制台 → 用户」新建普通用户，关闭「启用访问所有媒体库」，仅勾选一个库。切换到该用户，确认首页和搜索只显示授权库。管理员仍能看到两库。
5. 关闭全部窗口，再从应用列表打开 Jellyfin。检查用户、媒体库与权限仍在，重开影片可继续播放。

## Dopa 总管

准备两个不同的电影文件夹和各一部 H.264/AAC MP4。下文用「验收电影」「受限电影」作为库名，用「Dopame QA Movie」作为一部约 60 秒电影的详情页标题，用「jf-viewer」作为专用测试账号。测试时替换为实际文件夹绝对路径、库名和详情页标题。请在 Jellyfin 自己的登录框输入真实密码。

### 按界面控件操作

让总管按名称读取和操作控件。可逐条发下面的任务，核对窗口、电影详情和账号权限。

| 核心任务 | 界面入口与预期结果 |
| --- | --- |
| 首次向导 | 在新安装的 Jellyfin 中启动向导，按「下一步」，通过「用户名」「密码」和「确认密码」配置测试管理员。通过「添加媒体库」与「文件夹」选择电影目录，点「完成」后登录，首页出现电影库。 |
| 扫描并看信息 | 打开「用户菜单 → 控制台」，点「扫描所有媒体库」。在首页打开「验收电影」，再打开「Dopame QA Movie」详情。核对标题、年份、时长与媒体信息。 |
| 直放并定位 | 按「播放」，聚焦播放器的进度条，使用方向键移动进度并观察时间变化。视频应从新的进度继续播放。 |
| 用户与库权限 | 进入「控制台 → 用户 → 添加用户」建立普通账号「jf-viewer」，在表单中取消「启用访问所有媒体库」，只勾选「验收电影」并保存。登录该测试账号，首页只能看到授权库，搜索不到受限库影片。 |

### 调用应用 Actions

在已经登录 Jellyfin 的窗口发自然语言指令。建库、扫描和修改用户需要 Jellyfin 管理员。修改权限会替换该用户现有的库访问清单，系统弹出确认后选择「允许」才执行。其余三个动作不会删除或覆盖用户数据。

| 动作 | 可交给总管的任务 | 预期结果 |
| --- | --- | --- |
| `add_movie_library` | 用 Jellyfin 的建库动作，把「视频」里的验收电影目录建为「验收电影」电影库。提供该目录的绝对路径。 | 返回库名和 ID，首页刷新后显示新库。 |
| `scan_movie_library` | 用 Jellyfin 的扫描动作刷新「验收电影」，找到「Dopame QA Movie」并告诉我时长和编码。 | 返回实际电影标题、年份、时长与音视频编码。 |
| `play_movie_at` | 用 Jellyfin 的播放动作，把「验收电影」里的「Dopame QA Movie」从第 23 秒开始直放。 | 在当前窗口播放，动作返回实测位置与 `DirectPlay`。 |
| `restrict_user_libraries` | 用 Jellyfin 的权限动作，让已有普通用户「jf-viewer」只访问「验收电影」。 | 系统确认后返回唯一允许的库名；该用户登录后搜索不到受限库的电影。 |

在 acdev 1.2.3 的开发模式下也可直接核对动作结果。将路径和名称替换为当前评测用的数据。

```sh
acdev action jellyfin add_movie_library '{"library":"验收电影","path":"/home/tester/视频/Jellyfin-QA"}' --session vm
acdev action jellyfin scan_movie_library '{"library":"验收电影","title":"Dopame QA Movie"}' --session vm
acdev action jellyfin play_movie_at '{"library":"验收电影","title":"Dopame QA Movie","seconds":23}' --session vm
acdev action jellyfin restrict_user_libraries '{"username":"jf-viewer","libraries":["验收电影"]}' --session vm
```

## AI 工具

使用 Codex 协助迁移、测试和文档编写。
