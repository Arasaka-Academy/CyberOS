# workspace/
> L2 | Parent: ../../AGENTS.md

成员列表
AGENTS.md: 本目录成员与职责地图。
DockerComposeAppDialog.tsx: 提供 DockerComposeAppDialog。
DockerCreateDialogs.tsx: 提供 DockerCreateDialogs, ContainerResources。
DockerDaemonSettingsDialog.tsx: 提供 DockerDaemonSettingsDialog。
DockerImageManagement.test.ts: DockerImageManagement 的行为回归。
DockerImageManagement.tsx: 提供 DockerImageManagement, DockerImageDetailsDialog。
DockerInspectDetails.test.ts: DockerInspectDetails 的行为回归。
DockerInspectDetails.tsx: 提供 DockerNetworkDetailsState, DockerVolumeDetailsState, DockerNetworkDetailsDialog, DockerVolumeDetailsDialog。
DockerResourceStatus.test.ts: DockerResourceStatus 的行为回归。
DockerResourceStatus.tsx: 提供 DockerResourceStatus。
DownloadCreateDialog.tsx: 下载创建；公网链接、BT 预览、文件多选与目录选择。
DownloadDeleteDialog.tsx: 删除确认；冻结任务清单、保留文件说明和批次进度。
DownloadSelectionToolbar.tsx: 已加载任务全选半选、选择数量和批删入口。
DownloadTaskList.tsx: 受控多选窗口列表；滚动分页、缺页补齐与阅读锚点。
DownloadTaskRow.tsx: 可多选下载行；状态图标、校验阶段和任务操作。
FilePreviewDialog.test.ts: FilePreviewDialog 的行为回归。
FilePreviewDialog.tsx: 提供 FilePreviewDialog。
HostAccessPicker.test.ts: HostAccessPicker 的行为回归。
HostAccessPicker.tsx: 提供 HostAccessPicker, hostAccessPickerBlocked, validContainerTarget。
HttpDownloaderPanel.test.ts: HttpDownloaderPanel 的行为回归。
HttpDownloaderPanel.tsx: 下载入口；持有任务选择、冻结删除目标并展示批次结果。
IscsiManagementCard.test.tsx: IscsiManagementCard 的行为回归。
IscsiManagementCard.tsx: 提供 IscsiManagementCard, IscsiInventory。
LocalTerminalPanel.test.ts: LocalTerminalPanel 的行为回归。
LocalTerminalPanel.tsx: 组合已访问的终端会话、工具栏和弹窗。
ManagementDashboard.test.ts: ManagementDashboard 的行为回归。
ManagementDashboard.tsx: 提供 ManagementDashboardItem, ManagementDashboardController, useManagementDashboard, ManagementDashboardControls。
ManagementSkeleton.tsx: 提供 SkeletonBlock, PanelContentSkeleton, ManagementWidgetSkeleton, FileListSkeleton。
MonitoringAlertsView.tsx: 提供 MonitoringAlertsView。
MonitoringPanel.test.tsx: MonitoringPanel 的行为回归。
MonitoringPanel.tsx: 监控概览、范围、规则和事件页，订阅与快照由 useMonitoringData 维护。
PanelHeader.test.ts: PanelHeader 的行为回归。
PanelHeader.tsx: 提供 PanelHeaderProps, PanelHeader, PanelHeaderActions, PanelHeaderAction。
PanelLoadingSkeletons.tsx: 提供 PhotoQuerySkeleton, PhotoTimelineSkeleton, DownloadsInitialSkeleton, TerminalTabsSkeleton。
PhotoLibraryPanel.test.ts: PhotoLibraryPanel 的行为回归。
PhotoLibraryPanel.tsx: 组合 photos 目录中的查询、操作、时间轴、地图与预览，上传队列常驻应用层。
PhotoUploads.tsx: 跨页面上传 Provider、逐文件进度与可收起浮窗。
PhotoMapView.tsx: 提供 configureMapLibreWorker, PhotoMapView, mapArchiveReady, PhotoMapDownloadPanel。
PhotoSearchFilterMenu.tsx: 提供 PhotoSearchFilterMenu, photoFilterMenuIsActive, photoFiltersWithTextOnly, mergePhotoFilterDraft。
ShareManagementPanel.test.ts: ShareManagementPanel 的行为回归。
ShareManagementPanel.tsx: 提供 ShareManagementPanel, ShareProtocolSection, shareStatusTone, shareStatusLabel。
ShareProtocolFields.tsx: 提供 ShareProtocolFields。
StorageFilePickerDialog.test.ts: StorageFilePickerDialog 的行为回归。
StorageFilePickerDialog.tsx: 提供文件、目录和镜像的模态选择器。
SystemEthernetManagement.test.ts: SystemEthernetManagement 的行为回归。
SystemEthernetManagement.tsx: 提供 SystemEthernetManagement。
SystemManagementPanel.test.tsx: 网络与存储管理面板的渲染回归。
SystemWifiManagement.test.ts: SystemWifiManagement 的行为回归。
SystemWifiManagement.tsx: 提供 SystemWifiManagement。
SystemWifiReadonly.test.ts: SystemWifiReadonly 的行为回归。
SystemWifiReadonly.tsx: 提供 SystemWifiReadonly。
WorkspaceFileActions.tsx: 文件行快捷按钮与更多菜单共用操作、键盘导航和焦点恢复。
WorkspaceFileControls.tsx: 存储池切换、搜索框与筛选菜单。
WorkspaceFileList.tsx: 文件表格、排序、面包屑、Git 状态和搜索片段。
WorkspaceFilePreview.tsx: 文件预览、编辑与解压入口、匹配当前文件的投屏控制。
WorkspaceFilesPanel.tsx: 组合文件标题栏、批量工具栏、列表、拖放和预览。
WorkspaceManagementPanel.test.ts: 管理面板兼容入口的分发、状态展示和可用操作回归。
WorkspacePane.test.ts: WorkspacePane 的行为回归。
WorkspacePane.tsx: 组合面板宿主和导航，管理终端首次挂载、移动可见性和常驻文件交互。
WorkspacePaneTypes.ts: 工作区入口的状态与回调契约。
WorkspacePanelBoundary.tsx: 提供 WorkspacePanelBoundary。
WorkspacePanelHost.tsx: 按需加载当前面板及五个独立管理模块，单独保留桌面终端实例。
WorkspacePanelLoading.test.tsx: WorkspacePanelLoading 的行为回归。
WorkspacePanelLoading.tsx: 提供 WorkspacePanelLoading。
WorkspacePanelRail.test.tsx: 导航顺序、双语标签、当前项和图标回归。
WorkspacePanelRail.tsx: 桌面工作区导航与当前面板标记。
download-task-cache.test.ts: download-task-cache 的行为回归。
download-task-deletion.ts: 串行删除确认目标；逐项进度与部分失败结果。
download-task-selection.ts: 按任务 ID 切换选择、校准加载集合与计算全选半选。
download-task-selection.test.ts: 选择快照、集合校准和串行部分失败回归。
download-history-gaps.ts: 连续补页边界与请求归属；重启恢复不释放新请求。
download-task-cache.ts: 版本化任务缓存；按 ID 合并、权威窗口删除与旧实例隔离。
terminal/: TerminalTabBar 管理标签交互，useTerminalTabs 管理请求、互斥操作与回滚，TerminalSessionView 持有连接。
use-download-tasks.ts: 下载同步；分页、窗口 SSE、控制互斥和版本化批删。
useFileActionDialogs.tsx: 管理文件操作弹窗、表单校验与提交锁，调用既有操作请求。
useFileTransfers.tsx: 常驻上传输入、文件拖放和单文件或批量下载。
useModalDialog.ts: 提供 closeModalForHome, useModalDialog。
useWorkspaceFiles.ts: 保持排序和文件交互状态，处理列表焦点、移动返回和选择清理。
ManagementWidgets.tsx: 管理面板共用的指标卡、图标与操作控件。
ManagementConsoleDialog.tsx: Docker 与虚拟机共享的交互式终端。
useVmManagement.ts: 宿主摘要、权限、实例操作和控制台会话。
VmInstanceDetails.tsx: 详情弹窗、生命周期按钮和状态格式。
VmCreateDialog.tsx: 虚拟机创建向导与 ISO 选择器。
VmManagementPanel.tsx: 虚拟机概览、实例列表和弹窗。
docker-presentation.ts: 容器状态色、内存、百分比及历史采样。
DockerRuntimePressure.tsx: CPU、内存和资源能力图表。
DockerInventory.tsx: 容器列表、状态提示及网络与卷清单。
DockerComposeInventory.tsx: 项目清单和编辑、部署、拉取、重启、停止、删除入口。
DockerContainerDetails.tsx: 容器详情和日志弹窗。
useDockerInspection.ts: 检查结果和弹窗打开、关闭动作。
useDockerManagement.ts: 引擎摘要、采样、事件订阅与操作动作。
DockerManagementPanel.tsx: Docker 概览、资源清单与操作弹窗。
useSystemSummary.ts: 摘要、加载状态、刷新及诊断提示。
NetworkTrafficMonitor.tsx: 接口流量曲线与采样状态。
NetworkInterfaceDetails.tsx: 接口详情、路由条目和速率格式。
SystemNetworkManagementPanel.tsx: 网络面板、接口状态与就绪概览。
storage-presentation.ts: 状态、容量、占用和 SMART 值格式化。
StorageHealthCharts.tsx: 存储健康、存储池使用率与磁盘容量图表。
StorageDiskDetails.tsx: 磁盘行、容量、分区及 SMART 明细。
StoragePoolDetailsDialog.tsx: 池详情、两步删除和名称确认。
StoragePoolCreateDialog.tsx: 存储池创建、磁盘可用性和清除确认。
SystemStorageManagementPanel.tsx: 存储池、磁盘、健康指标和 iSCSI 面板。
MonitoringChart.tsx: 图表坐标、曲线、缺口与按时间合并的数据点。

[PROTOCOL]: Update this header on change, then check AGENTS.md
