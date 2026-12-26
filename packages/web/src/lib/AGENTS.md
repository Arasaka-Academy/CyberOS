# lib/
> L2 | Parent: ../AGENTS.md

成员列表
AGENTS.md: 本目录成员与职责地图。
agent-composer.ts: 输入状态、提交条件与消息投递模式。
agent-job-state.test.ts: agent-job-state 的行为回归。
agent-job-state.ts: 提供 ActiveAgentJobState, EMPTY_ACTIVE_AGENT_JOB, markActiveAgentJobRunning, markActiveAgentJobWaitingApproval。
browser-audio-focus.test.ts: browser-audio-focus 的行为回归。
browser-audio-focus.ts: 提供 acquireBrowserAudioFocus。
browser-notifications.ts: 当前浏览器的显式 Push 订阅、身份恢复、偏好与观察确认。
browser-notifications.test.ts: 权限手势、幂等注册、身份恢复与受控跳转回归。
browser-notification-worker.test.ts: 根 Service Worker 的必展示与同源窗口跳转回归。
chat-paths.test.ts: chat-paths 的行为回归。
chat-paths.ts: 提供 WorkspaceMessagePath, MessagePathSegment, resolveWorkspaceMessagePath, resolveWorkspaceMessageLink。
client-id.test.ts: client-id 的行为回归。
client-id.ts: 提供 createClientId。
docker-compose-apps.test.ts: docker-compose-apps 的行为回归。
docker-compose-apps.ts: 提供 DockerComposeEnvironmentFormRow, DockerComposeAppForm, initialDockerComposeAppForm, dockerComposeAppForm。
docker-create-form.test.ts: docker-create-form 的行为回归。
docker-create-form.ts: 提供 DockerCreateKind, DockerCreateForm, initialDockerCreateForm, validateDockerCreateStep。
docker-daemon.test.ts: docker-daemon 的行为回归。
docker-daemon.ts: 提供 DockerDaemonTone, DockerDaemonJsonValidation, validateDockerDaemonJson, dockerDaemonTone。
docker-images.test.ts: docker-images 的行为回归。
docker-images.ts: 提供 isValidDockerImageReference, filterDockerImages, dockerImageDisplayName, dockerImageDeleteTargets。
docker-inventory.test.ts: docker-inventory 的行为回归。
docker-inventory.ts: 提供 DockerImageUsage, sortDockerContainers, sortDockerImages, sortDockerNetworks。
downloads-api.ts: 下载 REST 边界；游标分页、观察版本和保留 HTTP 状态的请求错误。
events.test.ts: events 的行为回归。
events.ts: 提供 reduceAgentToolActivities, eventToTranscriptMessage, getEventJobId。
file-listing-sort.test.ts: file-listing-sort 的行为回归。
file-listing-sort.ts: 提供 FileSortDirection, FileSortKey, FileSortState, sortEntries。
file-selection.test.ts: file-selection 的行为回归。
file-selection.ts: 提供 FileSelectionMode, FileDownloadMode, fileDownloadMode, updateFileSelection。
format.test.ts: format 的行为回归。
format.ts: 提供 toErrorMessage, formatFileModifiedAt。
layout.test.ts: layout 的行为回归。
layout.ts: 提供 DEFAULT_SPLIT_WIDTH, MIN_CHAT_WIDTH, MIN_WORKSPACE_WIDTH, SPLIT_WIDTH_STORAGE_KEY。
management-dashboard-layout.test.ts: management-dashboard-layout 的行为回归。
management-dashboard-layout.ts: 提供 ManagementDashboardId, ManagementDashboardBreakpoint, ManagementDashboardWidgetSize, ManagementDashboardWidgetDefinition。
music-api.test.ts: music-api 的行为回归。
music-api.ts: 提供 MusicApiError, musicRequest, getMusicPlayer, sendMusicCommand。
music-state.test.ts: music-state 的行为回归。
music-state.ts: 提供 VersionedMusicSnapshot, acceptMusicSnapshot, moveQueueItem, MusicLyricLine。
network-traffic.test.ts: network-traffic 的行为回归。
network-traffic.ts: 提供 NetworkTrafficRate, calculateNetworkTrafficRate。
notification-navigation.ts: 通知会话深链接；直接读取历史会话，不依赖最近会话列表。
notification-navigation.test.ts: 历史会话直读与 URL 参数校验。
notification-observation.ts: 当前会话、焦点与实际内容展示的免打扰规则。
notification-observation.test.ts: 后台、未渲染、非当前会话与未完成内容不确认。
use-browser-notifications.ts: 通用通知 SSE、有界重试的展示确认与通知点击跳转。
playback-dock-state.test.ts: playback-dock-state 的行为回归。
playback-dock-state.ts: 提供 readPlaybackBarExpanded, writePlaybackBarExpanded, getPlaybackDockState。
playback-menu-layout.test.ts: playback-menu-layout 的行为回归。
playback-menu-layout.ts: 提供 playbackMenuLayout。
playback-state.test.ts: playback-state 的行为回归。
playback-state.ts: 提供 playbackControlTarget, acceptPlaybackRevision。
photo-uploads.ts: 照片逐文件上传快照；媒体先于 XMP，失败后继续队列。
photo-uploads.test.ts: 验证上传字节、处理状态、重复文件名与部分失败。
preview-settings.test.ts: preview-settings 的行为回归。
preview-settings.ts: 提供 BYTES_PER_MEBIBYTE, DEFAULT_PREVIEW_FILE_SIZE_LIMIT_BYTES, MIN_PREVIEW_FILE_SIZE_LIMIT_BYTES, MAX_PREVIEW_FILE_SIZE_LIMIT_BYTES。
remote-keys.ts: 提供 isBackKey, isHomeKey。
session-api.test.ts: session-api 的行为回归。
session.test.ts: session 的行为回归。
session.ts: 提供 LoadedSessionEntries, isAgentSession, loadEntriesForSession, loadFileListingForView。
source-highlight.ts: 按需注册并复用预览、聊天、编辑器的语言高亮规则。
spreadsheet-preview.ts: 提供 loadSpreadsheetPreview。
storage-pool-settings.test.ts: storage-pool-settings 的行为回归。
storage-pool-settings.ts: 提供 STORAGE_POOL_STORAGE_KEY, readStoredStoragePoolId, writeStoredStoragePoolId。
system-bluetooth.test.ts: system-bluetooth 的行为回归。
system-bluetooth.ts: 提供 parseSystemBluetoothStatus。
system-ethernet.test.ts: system-ethernet 的行为回归。
system-ethernet.ts: 提供 SystemEthernetTone, parseSystemEthernetStatus, systemEthernetDeviceTone, validateSystemEthernetConfig。
system-wifi.test.ts: system-wifi 的行为回归。
system-wifi.ts: 提供 SystemWifiNetworkGroup, groupSystemWifiAccessPoints, validSystemWifiSsid, validSystemWifiPassword。
tailscale-api.ts: 提供 TailscaleApiError, getSystemTailscale, loginSystemTailscale, updateSystemTailscaleService。
tailscale-settings.test.ts: tailscale-settings 的行为回归。
tailscale-settings.ts: 提供 TailscaleDraft, createTailscaleDraft, tailscaleSettingsPatch, receiveTailscaleStatus。
terminal-tabs.test.ts: terminal-tabs 的行为回归。
terminal-tabs.ts: 提供 TerminalTabNavigationKey, terminalTabLabel, terminalTabNavigationTarget, shouldInitializeTerminalTabs。
terminal-theme.ts: 提供 terminalOptions, applyTerminalOptions。
terminal-workbench.test.ts: terminal-workbench 的行为回归。
terminal-workbench.ts: 提供 TERMINAL_INPUT_LIMIT_BYTES, TerminalStatus, TerminalViewState, TerminalPasteTarget。
toast.test.ts: toast 的行为回归。
toast.ts: 提供 TOAST_DISMISS_MS, scheduleToastDismissal。
tooltip-layer.ts: 提供 mountTooltipLayer。
tooltip-position.test.ts: tooltip-position 的行为回归。
tooltip-position.ts: 提供 TooltipLayout, tooltipPosition, measureTooltipPosition。
tooltip.test.ts: tooltip 的行为回归。
tooltip.ts: 提供 positionTooltip, tooltipDescription。
trailing-single-flight.test.ts: trailing-single-flight 的行为回归。
trailing-single-flight.ts: 提供 TrailingSingleFlight, createTrailingSingleFlight。
transcript.test.ts: transcript 的行为回归。
transcript.ts: 提供 TranscriptPhase, TranscriptItem, TranscriptState, TranscriptAction。
uploads.test.ts: uploads 的行为回归。
uploads.ts: 提供 UploadStatus, UploadSource, UploadItemState, UploadBatchState。
use-bluetooth-transfers.test.ts: use-bluetooth-transfers 的行为回归。
use-bluetooth-transfers.ts: 提供 useBluetoothTransfers, parseBluetoothTransfersEvent。
use-system-bluetooth-status.ts: 提供 useSystemBluetoothStatus。
use-system-wifi-status.ts: 提供 useSystemWifiStatus。
use-vod-player-polling.test.ts: 播放器轮询间隔策略的行为回归。
use-vod-player-polling.ts: 工作区可见时的播放器状态轮询和轮询间隔策略。
use-vod-player-actions.test.ts: 播放器错误码、错误状态和上下文保留回归。
use-vod-player-actions.ts: VOD 播放、控制、重试、音乐接管和错误状态动作。
use-app-shell-runtime.ts: 应用壳层工作区导航、移动视图切换和分栏布局交互。
use-app-lifecycle-sync.ts: 页面可见和网络恢复时的应用级会话、队列与通知同步监听。
use-app-preferences.ts: 语言与文件预览大小偏好的状态、持久化和切换动作。
use-settings-overlay-runtime.ts: 设置弹层生命周期、移动端路由同步和设置资源边界。
use-settings-runtime.ts: 按可见分类读取资源、填充表单，隔离每轮设置并刷新状态屏快照。
use-storage-summary-runtime.test.ts: 存储摘要到可用工作区存储池选项的派生回归。
use-storage-summary-runtime.ts: 存储摘要初始加载、刷新和可用存储池派生运行时。
use-agent-session-runtime.ts: 会话列表、切换、快照、通知跳转和订阅协调。
use-settings-actions.ts: 按分类声明保存整页表单，处理下载、Indexer 和照片操作，保持每轮设置中的通知与网络回调稳定。
use-work-queue-runtime.test.ts: 队列作用域、操作过滤与去重、历史上限以及批处理终态回归。
use-work-queue-runtime.ts: 审批、文件批处理、文件操作、Docker/VM 操作队列，统一记录文件操作，负责去重刷新、竞态丢弃和批处理终态联动。
use-workspace-file-browser.ts: 工作区文件池、路径导航、列表读取和搜索状态。
use-workspace-file-operations.test.ts: 文件重命名路径映射的操作领域回归。
use-workspace-file-operations.ts: 文件重命名、删除、传输、批处理、解压和建目录编排，向队列报告操作。
use-workspace-file-preview.ts: 工作区文件元数据、文本预览和预览大小限制的加载边界。
use-workspace-actions.test.ts: 工作区存储池过滤与编辑器保存状态回归。
use-workspace-actions.ts: Capability 审批、文件回滚和编辑器保存后的工作区动作。
video-api.ts: 提供 mediaRequest, getVideoHome, getVideoFilterOptions, getVideoDetail。
video-progress.test.ts: video-progress 的行为回归。
video-progress.ts: 提供 VIDEO_PROGRESS_STORAGE_PREFIX, VideoProgressIdentity, StoredVideoProgress, videoProgressStorageKey。
vm-create-form.test.ts: vm-create-form 的行为回归。
vm-create-form.ts: 提供 VmCreateForm, isArmVmArchitecture, initialVmCreateForm, vmSnapshotName。
vod-player-status.test.ts: vod-player-status 的行为回归。
vod-player-status.ts: 提供 acceptVodPlayerStatus。
workspace-panel-settings.test.ts: workspace-panel-settings 的行为回归。
workspace-panel-settings.ts: 复用面板定义，读取和保存上次打开的工作区面板。
workspace-search.ts: 文件浏览和筛选菜单共享的搜索选项、默认值与筛选判断。
agent-session-stream.ts: 从快照游标订阅会话事件，隔离重连与过期响应。
agent-session-stream.test.ts: 游标、事件去重与重连时序回归。
use-agent-session-runtime.test.ts: 会话路径、加载与操作的回归测试。
use-agent-turn.ts: 消息提交、取消、重试、活动任务与工具记录。
browser-video.ts: 直放与按需 HLS 初始化、原生回退和卸载清理。
browser-video.test.ts: 直放定位、播放错误、流切换和旧事件隔离。
monitoring-stream.ts: 监控事件解析、序列检查与窗口合并。
monitoring-stream.test.ts: 监控协议和独立生产者序列回归。
use-monitoring-data.ts: 范围选择、并发快照请求、可见性和增量刷新。
page-resume.ts: 可见页面恢复与重新联网的监听和清理。
page-resume.test.ts: 隐藏与移除监听后的刷新约束。
settings-resources.ts: 设置资源、读取轮次、请求复用、局部重试与快照。
settings-resources.test.ts: 验证请求复用、重试和过期结果隔离。
use-system-status.ts: Wi-Fi 和蓝牙事件订阅与重连状态。

[PROTOCOL]: Update this header on change, then check AGENTS.md
