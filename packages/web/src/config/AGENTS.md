# packages/web/src/config/
> L2 | Parent: ../AGENTS.md

成员列表
AGENTS.md: 本目录成员和依赖边界。
iscsi.test.ts: iscsi 的行为与契约验证。
iscsi.ts: 公开 ISCSI_REFRESH_EVENT, IscsiTargetForm, iscsiGiBToBytes, parseIscsiInitiators 等接口。
settings-registry.ts: 定义设置分类顺序、分组、翻译键、必需和独立资源、保存目标，不依赖页面组件。
settings.test.ts: 验证导航顺序、双语文案、资源依赖、保存目标和表单转换。
settings.ts: 提供设置分类的本地化、状态派生和表单默认值。
share-settings.test.ts: share-settings 的行为与契约验证。
share-settings.ts: 公开 SHARE_PROTOCOLS, DLNA_MEDIA_TYPES, SHARE_SETTINGS_CHANGED_EVENT, ShareAccountFormState 等接口。
status.ts: 公开 AppStatus。
storage-pool.test.ts: storage-pool 的行为与契约验证。
storage-pool.ts: 公开 STORAGE_RAID_LEVELS, STORAGE_FILESYSTEMS, StoragePoolFormState, StoragePoolValidationCode 等接口。
workspace-panels.ts: 定义工作区面板 ID、桌面顺序、管理面板集合、路由校验与加载标题。

[PROTOCOL]: Update this header on change, then check AGENTS.md
