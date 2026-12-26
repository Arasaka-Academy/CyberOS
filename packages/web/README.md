# web — Web、移动端与 TV 的 React 界面

`@cyberos/web` 是 CyberOS 的浏览器工作空间，使用 React 19、TypeScript 和 Vite。它提供 Agent 会话、NAS 文件与管理面板、媒体库、播放控制、系统设置和通知，并复用公共状态支持桌面和移动端；TV 使用独立入口。

浏览器通过 API 的 HTTP、SSE 和 WebSocket 访问系统。数据库、文件写入和主机特权由后端执行，前端的确认与校验需与服务端保护配合。

[返回工作空间总览](../README.md) · [包定义](package.json) · [前端设计规范](../../docs/src/content/docs/reference/frontend-design.md)

## 架构图

![Web、业务面板、共享播放状态与 TV 入口架构](docs/architecture.svg)

App 负责公共会话和页面协调；业务面板按职责维护局部状态。Playback/Music provider 位于应用上层，使面板切换与播放器生命周期分离。

## 启动与入口

| 入口 | 行为 |
| --- | --- |
| [src/main.tsx](src/main.tsx) | 初始化 i18n，挂载 StrictMode/App/TooltipLayer，处理 boot screen 与失败 |
| [src/App.tsx](src/App.tsx) | AppearanceProvider → MobileNavigationProvider → PlaybackProvider → MusicProvider → PhotoUploadsProvider → AppContent，协调领域运行时和跨区域动作 |
| [src/tv/main.tsx](src/tv/main.tsx) | 独立 TV 页面、输入法、i18n、TvApp、TooltipLayer 与 TV 样式 |
| [vite.config.ts](vite.config.ts) | 主页面与 `tv/index.html` 双入口；开发代理 `/api`/`/health` |

App 并非统一全局 store：一些业务数据由 App 通过 props/callback 传入，专题面板和设置页也有自己的 API 请求、草稿与局部状态。

## 源码与内部模块导航

| 模块 | 职责与关键边界 |
| --- | --- |
| [components/app](src/components/app) | 按路由挂载聊天，保持工作区和浏览器播放器常驻，组合抽屉、设置、编辑器和移动端播放控件 |
| [components/chat](src/components/chat) | 消息/工具活动展示、composer、IME/Enter、滚动锚定，SSE 由 [会话运行时](src/lib/use-agent-session-runtime.ts) 管理 |
| [components/workspace](src/components/workspace) | 文件选择/上传/预览与 Docker、VM、共享、存储、终端、照片、下载、监控面板 |
| [components/settings](src/components/settings) | 分类、搜索、表单、领域设置与秘密输入；页面保存方式按领域实现 |
| [components/playback](src/components/playback) | 浏览器/NAS 播放状态、全局菜单/底栏、音量与 BrowserPlayer |
| [components/photos](src/components/photos) | 照片查询、批量操作、时间轴与预览。工作区保留面板入口和常驻上传队列 |
| [components/media](src/components/media) | 媒体搜索、刷新、封面占位与跨页合并 |
| [components/music](src/components/music) | 音乐目录、队列、歌单、歌词、筛选和 NAS 播放接管 |
| [components/video](src/components/video) | 首页/电影/剧集/合集、详情、待看和播放目标选择 |
| [components/preview](src/components/preview) | 文本/Markdown/图片/音视频/PDF/Office 分派和专门 VOD 控件 |
| [components/editor](src/components/editor) | 文本编辑、700ms 防抖保存、显式保存和修改时间冲突 |
| [components/file](src/components/file) | 文件视觉分类和图标，不能替代 MIME/授权判断 |
| [components/activity](src/components/activity) | 上传、批量文件和操作活动，取消/回滚交由回调执行 |
| [components/notifications](src/components/notifications) | 操作、蓝牙、告警分栏，已读与告警确认分开 |
| [components/power](src/components/power) | 关机/重启的明确确认、busy 与焦点控制 |
| [components/common](src/components/common) | Portal、CustomSelect、Switch、筛选、tooltip 和共享视觉组件 |
| [mobile](src/mobile) | hash 路由、返回优先栈、scope、内存视图状态和滚动恢复 |
| [tv](src/tv) | 大屏目录、遥控/手柄导航、方向焦点、拼音输入和播放控制适配 |
| [lib](src/lib) | API adapter、事件/状态归并、偏好存储、上传/选择/布局 helper 与 hooks |
| [config](src/config) | 设置分组、共享/存储/iSCSI 表单转换与验证，不执行主机动作 |
| [i18n](src/i18n) | 中英文资源、初始化、语言偏好和格式化 |
| [styles](src/styles)、[styles.css](src/styles.css) | 共享 tokens 映射、业务层样式、响应式和交互层 |
| [src/api.ts](src/api.ts) | Web REST 客户端的公开入口，保留原有类型、函数与错误类的导入路径 |
| [platform/api-client](src/platform/api-client) | 按领域维护请求与响应类型，复用 [HTTP 处理](src/platform/api-client/http.ts) 和 [二进制上传](src/platform/api-client/upload.ts) |

领域客户端负责路径编码、请求体与响应字段的转换。文件、照片共用上传进度与取消处理，种子预览保留 FormData。[下载分页与版本化操作](src/lib/downloads-api.ts) 和 [Tailscale](src/lib/tailscale-api.ts) 保留各自的响应校验与错误类型。客户端不能反向导入公开入口、App 或界面组件，运行 `npm run web:architecture` 可检查这些依赖。该检查也覆盖整个 `lib/` 与 `config/`，两者均不能反向导入组件或应用入口。

## 系统设置

[分类注册表](src/config/settings-registry.ts) 维护 6 组 29 页的顺序、翻译键、资源依赖和整页保存目标。[页面注册表](src/components/settings/settings-pages.tsx) 按同一组分类 ID 绑定图标、模块和页面参数。新增分类时要同时补齐这两处，页面组件只声明自己用到的参数。

[设置外壳](src/components/settings/SettingsModal.tsx) 保留搜索词、焦点和移动端返回状态。[正文宿主](src/components/settings/SettingsPageHost.tsx) 管理等待、出错和重试。外观、文件与预览两页可直接使用，其余页面在选中时加载模块，同时由 [设置运行时](src/lib/use-settings-runtime.ts) 读取该页声明的资源。[资源存储](src/lib/settings-resources.ts) 负责请求复用、局部重试和关闭后的结果隔离。

- `save` 指定整页表单依赖的配置和[保存动作](src/lib/use-settings-actions.ts)。保存前必须读到该配置。
- `required` 指定打开正文还需等待的资源。例如系统状态屏需要配置和预览快照都就绪。
- `independent` 允许各部分分别显示和重试。例如索引状态读取失败时仍可编辑索引配置。

## Agent 会话：快照与增量分开

[会话运行时](src/lib/use-agent-session-runtime.ts) 加载会话列表，再取得当前会话记录和审批。transcript 返回历史、运行状态与游标；恢复后由[会话订阅](src/lib/agent-session-stream.ts) 从该游标建立 EventSource，事件归并由 [transcript](src/lib/transcript.ts)、[events](src/lib/events.ts) 和 [agent-job-state](src/lib/agent-job-state.ts) 等 helper 协作。

异步结果受当前 session、请求 ID 和卸载状态约束；事件通过 runId、sequence 和 job ID 识别归属，避免旧回调污染切换后的会话。ChatPane 接收展示状态和操作回调，不自行创建另一条 SSE。

[输入区](src/components/chat/ChatComposer.tsx) 与[任务逻辑](src/lib/use-agent-turn.ts) 区分普通 prompt、steer 和 follow_up，使用临时消息提供提交反馈，服务器确认后替换。输入法 composing 时 Enter 不提交；滚动逻辑在贴底跟随和用户阅读历史之间保持锚定。

## Workspace 与文件操作

[`workspace-panels.ts`](src/config/workspace-panels.ts) 定义 13 个面板的 ID、桌面顺序、管理面板集合与加载标题。路由和面板偏好使用同一个 ID 校验函数。[`mobile/apps.ts`](src/mobile/apps.ts) 绑定图标和导航文案，保留移动端应用列表、主屏和 Dock 的独立顺序。

`WorkspacePane` 组合桌面导航和 `WorkspacePanelHost`。文件视图随应用加载。Docker、虚拟机、网络、存储、共享从五个独立入口按需加载。Docker 和虚拟机共用控制台，网络与存储共用摘要加载和告警去重。终端使用独立的加载和错误边界，桌面首次访问后保留实例，宽度不超过 1040px 时只挂载当前可见的终端。下载、媒体、监控等面板仍各自管理请求与订阅。

`useWorkspaceFiles` 随外壳常驻，切换面板会清除批量选择和行菜单，同时保留排序和上传输入。`WorkspaceFilesPanel` 组合存储池、搜索、表格与预览。行按钮和更多菜单复用相同动作，`useFileActionDialogs` 负责校验与提交锁，操作仍交给原有文件请求和审批流程。文件浏览与筛选菜单通过 [`workspace-search.ts`](src/lib/workspace-search.ts) 共享搜索选项。

[终端标签](src/components/workspace/terminal/useTerminalTabs.ts) 处理加载、切换与互斥操作。终端用 xterm/FitAddon 接收输出并发送输入与 resize，经 API WebSocket 接到 terminald。[监控订阅](src/lib/use-monitoring-data.ts) 只在页面可见时开启。[事件合并](src/lib/monitoring-stream.ts) 保留选定时间窗，遇到重连或序列缺口时重新读取快照。下载使用独立任务 SSE。

文件编辑保存带 `expectedModifiedAt`，冲突时阻止自动覆盖。关闭前有未保存修改会尝试保存，失败保留弹窗。Office 预览按需加载渲染器、支持取消并清理资源，链接受协议限制。Markdown 不应作为执行原始 HTML 的通道。

聊天、文件预览和编辑器共用 [HighlightedCode](src/components/common/HighlightedCode.tsx)。遇到需要高亮的代码时才加载语言规则，等待或加载失败时仍可查看和编辑原文。相册在离线地图就绪后并行加载地图引擎和样式，快速重开也会等待样式就绪再创建画布。若样式下载失败，重新打开地图即可重试。

## 播放与媒体所有权

PlaybackProvider 分别持有 NAS 状态和浏览器 session。NAS 状态由 API/SSE 与兜底刷新同步，控制带 serviceInstanceId、expectedSessionId 等归属条件；音乐队列还带 expectedQueueVersion，并在冲突时刷新/请求接管。

“此设备”创建 media-streamer session。[浏览器视频源](src/lib/browser-video.ts) 直接绑定可直放的文件。重封装和转码会话就绪后才加载 Hls.js，优先使用 MSE，不支持时检查原生 HLS。停止或替换会话会清理旧视频源并丢弃迟到的回调。转码 seek 可通过创建替代流完成，进度由 API 保存；关闭菜单或切换库页面不应销毁仍在播放的底层播放器。

NAS 音乐与原生视频共享播放所有权，浏览器视频另有执行路径。TV 页面复用目录和 provider，通过 API 控制 NAS；原生 mpv 全屏控件由 Linux 播放链路实现，不是浏览器 DOM 覆盖在 mpv 上。

## 移动端、弹层与设计约束

移动端使用 `#/home` 与 `#/app/<id>`，返回先消费按优先级排列的 handler，再退路由/首页。handler 绑定当前 route scope；ViewStateStore 仅在挂载期内存保存，页面刷新后不会自动持久恢复。

ModalPortal 按深度/层级组织 Portal，并注册移动返回。焦点圈定、Escape 和关闭阻塞由具体 dialog 或 hook 协作，不是 Portal 自动为所有弹层完成。通知和电源弹窗有各自焦点/确认逻辑；busy 期间保护需要完成的操作。

当前界面采用统一深色、密集工业 HUD。根 tokens 来自 shared，base.css 映射语义变量，styles.css 依次导入业务、responsive、interaction 等层；TV 样式有独立入口。公共 token、断点或交互语义变化须同步设计规范。

[双语资源入口](src/i18n/resources.ts) 同步组合各领域的英文和简体中文资源。修改文案时在所属领域文件维护两种语言，资源测试检查键名与插值变量。

## 开发与验证

在仓库根目录运行，配合独立开发数据根的 API：

```bash
npm run dev -w @cyberos/web
npm run web:architecture
npx vitest run packages/web scripts/web-architecture.test.mjs
(cd docs && npx playwright test --config mobile.playwright.config.mjs)
npm run build -w @cyberos/web
```

Vite 默认 `127.0.0.1:5173`，代理 API 到 `127.0.0.1:3010`，支持 WebSocket。生产静态产物由 API 提供，不运行 Vite 开发服务器。

UI 改动除类型/测试/构建外，应在浏览器核对中英文、桌面/窄屏、键盘焦点/Escape、加载/错误、滚动和 reduced motion。模拟 API/播放器测试不证明真实主机动作、物理音视频输出或客户端终端交互。
