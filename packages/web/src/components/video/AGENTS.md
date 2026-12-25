# video/
> Parent: ../../AGENTS.md

- `VideoLibraryPanel.tsx` 保持工作区按需入口。TV 主界面仍有独立入口。
- `useVideoLibrary.ts` 管理首页与分类读取、事件订阅、翻页和刷新。列表与续页共用 `video-library.ts` 里的筛选范围，切换查询时废弃旧请求。
- `useVideoDetail.ts` 管理详情、季和版本选择、滚动及返回焦点。详情、海报、合集、筛选和匹配管理各有独立组件。
- `useVideoPlayback.ts` 在此设备与 NAS 命令之间分流。NAS 接管先确认，再检查服务实例与会话。视频节点和播放器生命周期由应用级 PlaybackProvider 管理。
- `VideoLibraryPanel.test.tsx` 和 `video-library.test.ts` 检查页面、筛选、分季、续播和接管约束。
