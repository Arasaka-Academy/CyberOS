# packages/web/src/platform/api-client/
> L2 | Parent: ../AGENTS.md

公开接口由 `../../api.ts` 汇总，客户端直接引用共享类型和传输函数。不要反向导入公开入口、App、组件或业务视图。目录名避开了浏览器测试用于拦截后端请求的 `**/api/**`。

| 模块 | 职责 |
| --- | --- |
| http.ts | 构造 JSON 请求、读取完整响应或指定字段、处理空响应和 HTTP 错误 |
| upload.ts | 文件与照片共用的 XHR 二进制上传、进度、取消和错误 |
| agent-api.ts | 会话、消息、任务、审批与输入请求 |
| audio-api.ts | 音频设置、设备、服务与语音会话 |
| bluetooth-api.ts | 蓝牙适配器、配对与文件传输 |
| docker-api.ts | Docker 镜像、容器、Compose、守护进程配置及回滚结果 |
| downloads-api.ts | 下载任务、设置与种子预览，分页与版本化操作保留在 `../../lib/downloads-api.ts` |
| files-api.ts | 目录、索引、搜索、预览、编辑、上传与文件操作 |
| media-api.ts | 媒体库、来源匹配、TV 与点播 |
| monitoring-api.ts | 监控、告警、联系人、值班与路由 |
| network-api.ts | 网络、以太网、Wi-Fi 与代理，Tailscale 保留在 `../../lib/tailscale-api.ts` |
| notifications-api.ts | 通知列表、未读数与已读操作 |
| photos-api.ts | 照片库、时间线、地图、语义搜索与上传 |
| settings-api.ts | 模型、Agent 策略、MCP、凭据与技能 |
| storage-api.ts | 存储池、iSCSI、共享与备份 |
| system-api.ts | 系统信息、状态屏、电源与运维任务 |
| terminal-api.ts | 终端标签页的初始化与生命周期 |
| vm-api.ts | 虚拟机配置、操作和控制台会话 |

[PROTOCOL]: Update this header on change, then check AGENTS.md
