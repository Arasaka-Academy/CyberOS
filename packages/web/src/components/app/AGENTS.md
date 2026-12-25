# packages/web/src/components/app/
> L2 | Parent: ../../AGENTS.md

这些组件只组合视图。App 持有跨区域状态，领域 Hook 负责请求、订阅和清理。

AppChatRegion.tsx: 根据聊天可见性挂载 Agent 作用域、懒加载边界和桌面播放入口。
AppWorkspaceRegion.tsx: 工作区保持挂载，转接文件、搜索、预览、队列、上传和播放操作。
AppOverlayRegion.tsx: 按顺序组合语音、通知、编辑器、设置、接管确认、移动播放栏、Dock 和常驻播放器，向设置外壳传入数据、动作和偏好。

[PROTOCOL]: Update this header on change, then check AGENTS.md
