# media/
> Parent: ../../AGENTS.md

- `MediaArtwork.tsx` 统一封面与海报的懒加载和加载失败占位。
- `MediaLibraryControls.tsx` 统一库刷新和搜索控件，搜索提交时机由各领域决定。
- `media-pages.ts` 按已有条目 ID 合并重叠分页，保留已显示的对象和顺序。
- `MediaLibraryControls.test.tsx` 验证移动端的刷新入口。生产代码不依赖具体媒体面板，不创建播放状态或媒体会话。
