# packages/web/src/
> L2 | Parent: ../../../AGENTS.md

成员列表
AGENTS.md: 本目录成员和依赖边界。
App.tsx: 根 Provider、领域运行时和跨区域协调，保留移动主屏、应用提示和分栏顺序。
api.test.ts: 通过公开入口验证文件路径和响应、审批、取消、上传进度、错误和空响应。
api.ts: 汇总领域客户端和公开类型，保留 Tailscale 与下载分页专用接口。
boot.test.ts: boot 的行为与契约验证。
file-type-utils.test.ts: file-type-utils 的行为与契约验证。
file-type-utils.ts: 公开 FileVisualKind, FileVisualInput, FileVisualDescriptor, FILE_TYPE_LABELS 等接口。
main.tsx: React 挂载入口。
preview-utils.test.ts: preview-utils 的行为与契约验证。
preview-utils.ts: 公开 StructuredPreviewKind, DelimitedPreviewDelimiter, TextPreviewDescriptor, HighlightedSource 等接口。
styles.css: Web 样式分层入口；下载多选等交互适配位于 app 层。
vite-env.d.ts: vite-env.d 模块入口或运行脚本。
components/: React 页面与界面组件。
components/app/: 聊天、工作区与浮层的视图组合，接收领域状态和动作，沿用各面板的 Props。
config/: 表单默认值和界面配置。
i18n/: 各业务领域的中英文资源、语言切换和格式化。
lib/: 领域数据、请求与事件生命周期，不导入组件或应用入口。
mobile/: 手机导航与布局。
platform/: 与界面无关的浏览器基础设施，包括领域 REST 客户端。
styles/: 视觉样式。
tv/: tv 子模块。
components/common/NumberField.tsx: 监控、告警和索引设置共用的非空数字输入。
components/media/: 音乐与影视共用的搜索、刷新、封面和分页合并。
components/photos/: 照片查询、批量操作、时间轴与预览。
components/playback/: 跨页面播放状态、视频节点与接管确认。

[PROTOCOL]: Update this header on change, then check AGENTS.md
