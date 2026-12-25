# music/
> Parent: ../../AGENTS.md

- `MusicLibraryPanel.tsx` 是工作区按需入口。首页、筛选、详情、曲目和歌单弹窗按职责分开，加载阶段沿用 `MusicLibrarySkeleton.tsx`。
- `useMusicLibrary.ts` 管理视图、检索、滚动与焦点恢复。`music-library.ts` 管理查询参数、分页、曲目可用性与分碟规则。搜索和艺人详情的各分区独立推进游标，取消上一轮读取。
- `MusicTrackList.tsx` 以歌单条目区分重复曲目，重排后按条目或目标位置恢复焦点。`MusicPlaylistDialogs.tsx` 只在打开时读取可选歌单。
- `useMusicPlayback.ts` 在用户操作后向 `MusicProvider.tsx` 提交播放命令。Provider 保留队列版本、NAS 播放会话与接管确认，页面切换不重建播放器。
- `MusicLibraryPanel.test.tsx` 和 `music-library.test.ts` 检查面板与数据行为，移动端刷新入口见相邻 media 目录的测试。
