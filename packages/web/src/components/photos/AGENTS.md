# photos/
> Parent: ../../AGENTS.md

- `../workspace/PhotoLibraryPanel.tsx` 保留工作区按需入口，上传队列驻留在应用层的 PhotoUploadsProvider。
- `usePhotoLibrary.ts` 管理查询、后台扫描、游标、筛选和滚动恢复。操作中、选中、预览、已翻页或离开顶部时保留当前快照。
- `photo-library.ts` 与测试维护查询值转换、连续日期分组、选择和运行状态判断。
- `usePhotoActions.ts` 管理选择、上传、扫描、导出和批量操作。移动范围受配置目录约束，删除保留二次确认。
- `PhotoQueryToolbar.tsx` 与 `PhotoRuntimeAlert.tsx` 显示筛选、状态和批量操作。
- `PhotoTimeline.tsx` 按服务端顺序呈现照片，管理缩略图与分页观察器。
- `PhotoLightbox.tsx` 恢复时间轴或地图预览，默认仅请求已脱敏元数据。
