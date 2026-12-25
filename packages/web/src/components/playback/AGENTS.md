# playback/
> Parent: ../../AGENTS.md

- `PlaybackProvider.tsx` 持有浏览器和 NAS 播放状态。播放目标、进度、音量与媒体节点独立于工作区面板的装卸。
- `BrowserPlayer.tsx` 保持单个浏览器视频节点。视频源绑定、按需加载 HLS 和销毁由 `../../lib/browser-video.ts` 管理。播放栏、侧栏菜单与输出设备控件共享播放状态。
- `PlaybackTakeoverDialog.tsx` 是音视频共用的接管确认界面，由调用方核对服务实例和会话并发出播放命令。忙碌时禁止关闭和重复确认。
- `PlaybackControls.test.tsx` 检查播放目标、进度与操作入口。
