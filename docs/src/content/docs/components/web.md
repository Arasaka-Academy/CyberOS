---
title: Web UI
description: React/Vite 工作区、预览、设置和管理面板。
type: reference
status: current
audience: [developer]
sourceOfTruth: [packages/web/src/App.tsx, packages/web/src/api.ts, packages/web/src/platform/api-client/http.ts, packages/web/src/platform/api-client/upload.ts, packages/web/src/config/settings-registry.ts, packages/web/src/components/settings/settings-pages.tsx, packages/web/src/components/settings/SettingsPageHost.tsx, packages/web/src/config/workspace-panels.ts, packages/web/src/components/workspace/WorkspacePane.tsx, packages/web/src/components/workspace/WorkspacePanelHost.tsx, packages/web/src/components/workspace/WorkspaceFilesPanel.tsx, packages/web/src/components/workspace/useWorkspaceFiles.ts, packages/web/src/lib/workspace-search.ts, packages/web/src/components/workspace/MonitoringPanel.tsx, packages/web/src/lib/use-monitoring-data.ts, packages/web/src/lib/monitoring-stream.ts, packages/web/src/lib/agent-session-stream.ts, packages/web/src/lib/use-agent-turn.ts, packages/web/src/lib/browser-video.ts, packages/web/src/lib/settings-resources.ts, packages/web/src/i18n/resources.ts, packages/web/src/components/workspace/HttpDownloaderPanel.tsx, packages/web/package.json]
sidebar:
  order: 1
---

`packages/web` 是 React 19 + Vite 7 单页应用，负责文件浏览、预览、chat、approval、operations、monitoring、terminal、HTTP/BitTorrent 下载、Docker/VM/share/storage 管理和设置。

Web 通过 `packages/web/src/api.ts` 导出 REST 请求函数和类型。`packages/web/src/platform/api-client/` 按领域组织请求，复用 `@cyberos/shared` 契约、HTTP 错误处理和文件上传逻辑。Tailscale 与下载分页继续使用 `src/lib/` 中的专用客户端。

前端通过 REST 读取状态，通过 SSE 订阅 agent/job/download 事件，通过 WebSocket 连接终端和 console。文件预览有大小限制，视频可使用 API 的 FFmpeg cache，中英文资源由 `i18n/resources.ts` 按领域组合。两种语言同步可用，切换语言无需重新加载页面。

工作区的 13 个面板共用 `config/workspace-panels.ts` 中的标识、路由校验和加载标题。`WorkspacePanelHost` 按需加载专题面板。Docker、虚拟机、网络、存储、共享各自有独立的加载入口。Docker 和虚拟机共用控制台，网络和存储复用摘要请求与告警去重。终端拥有独立的加载和错误边界。桌面端切换面板时保留已打开的终端实例，宽度不超过 1040px 时离开终端会卸载其视图。

文件面板通过 `useWorkspaceFiles` 保留排序和上传输入。切换面板时清除批量选择和行菜单。文件浏览和筛选菜单共用 `lib/workspace-search.ts` 的搜索选项，操作弹窗通过原有回调提交请求。

聊天视图按会话导航、消息记录、审批和输入区拆分。会话运行时先恢复快照，再由 `lib/agent-session-stream.ts` 从游标接收增量事件。`lib/use-agent-turn.ts` 管理消息提交、取消和重试，切换会话后忽略旧会话的异步结果。

照片、音乐和影视各自管理筛选、翻页和详情。音乐与影视共用封面、搜索、刷新和接管确认。浏览器播放器常驻应用层，直放文件无需加载 Hls.js。重封装和转码会话就绪时按需加载该库，保留原生 HLS 回退。

顶层“监控”面板提供 `1h/6h/24h/7d/30d/1y` 范围，展示主机、容量、温度和 CyberOS 状态。进入面板或切换范围时并行读取概览和时间序列。页面可见时通过 SSE 合并采样和告警，隐藏时关闭订阅，重连或发现序列缺口时重新读取快照。指标缺口保持断线，面板分别呈现 disabled、starting、partial/degraded 和 offline/unavailable。

系统设置的 29 个页面分为 6 组。`config/settings-registry.ts` 声明分类、资源依赖和整页保存目标，`components/settings/settings-pages.tsx` 绑定图标和页面所需参数。外观、文件与预览两页随外壳加载，其余页面在进入时加载。移动端只显示分类列表时不会请求概览。

`lib/settings-resources.ts` 复用同一轮打开期间的在途请求。设置页会等待必需配置就绪后再显示表单。照片库、处理配置和照片状态可以分别加载和重试，索引状态读取失败也不影响编辑索引配置。关闭设置后，上一次打开时发出的请求不会覆盖新表单。

前端视觉、布局、交互和响应式约束见[前端设计语言](/docs/reference/frontend-design/)。该文档是新增或修改 Web UI 时的设计参考和验收基线。
