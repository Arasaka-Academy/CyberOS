# scripts/
> L2 | Parent: ../AGENTS.md

成员列表
AGENTS.md: 本目录成员和依赖边界。
app-region-tests.mjs: 复用聊天夹具，验证跨断点聊天草稿、文件搜索、操作记录、提示与播放器常驻。
chat-tool-activity-tests.mjs: 注册工具摘要、筛选、终态与轮次浏览器验收；复用聊天夹具。
build-photos-basemap.sh: build-photos-basemap 模块入口或运行脚本。
check-node-version.mjs: 公开 assertMinimumNodeVersion。
check-node-version.test.mjs: check-node-version 的行为与契约验证。
cybermachine-build-local.mjs: 公开 buildLocalRust。
cybermachine-build-local.test.mjs: cybermachine-build-local 的行为与契约验证。
cybermachine-builder.Dockerfile: cybermachine-builder 模块入口或运行脚本。
cybermachine-runtime.mjs: 公开 COMPONENTS, applyDeployment, rollbackDeployment。
cybermachine-runtime.test.mjs: cybermachine-runtime 的行为与契约验证。
dependency-security-advisories.json: dependency-security-advisories 静态数据。
dependency-security.test.mjs: dependency-security 的行为与契约验证。
deploy-cybermachine.mjs: 公开 shellQuote, parseOptions, resolvePeerHost, buildPlan 等接口。
deploy-cybermachine.test.mjs: deploy-cybermachine 的行为与契约验证。
generate-appearance-assets.ts: generate-appearance-assets 模块入口或运行脚本。
generate-build-info.mjs: 公开 collectBuildInfo, writeBuildInfo。
generate-build-info.test.mjs: generate-build-info 的行为与契约验证。
generate-protocol-bindings.mjs: generate-protocol-bindings 模块入口或运行脚本。
prepare-iscsi-dkms.mjs: 公开 prepareIscsiDkms。
prepare-iscsi-dkms.test.mjs: prepare-iscsi-dkms 的行为与契约验证。
release-workflow.test.mjs: release-workflow 的行为与契约验证。
release.mjs: release 模块入口或运行脚本。
release.test.mjs: release 的行为与契约验证。
settings-browser-fixtures.mjs: 公开 nvrSettingsFixture, populatedSettings。
settings-test-workbook.mjs: 公开 settingsTestWorkbook。
sqlite-security.test.mjs: sqlite-security 的行为与契约验证。
sync-cyberui-date-picker.mjs: sync-cyberui-date-picker 模块入口或运行脚本。
sync-cyberui-slider.mjs: 从固定上游提交同步滑块并校验来源哈希。
test-card-surfaces.mjs: test-card-surfaces 的行为与契约验证。
test-chat-session-switch.mjs: 提供隔离浏览器夹具，验证会话、阅读位置和凭据，注册应用跨区域和工具验收子集。
test-download-panel.mjs: 下载状态图标、多选删除、窗口快照、一万条历史滚动和响应式浏览器验收。
test-download-settings.mjs: 验证独立下载设置页、目录选择和下载任务创建。
test-nvr-browser.mjs: test-nvr-browser 的行为与契约验证。
test-notifications-browser.mjs: 隔离通知设置、历史会话、展示确认与本地注入后台推送验收。
test-photos-semantic-browser.mjs: 照片搜索、上传浮窗、部分失败和窄屏浏览器验收。
test-settings-browser.mjs: 验证设置页按需加载、表单保存、同步期间的草稿保留、分组导航、主题与响应布局。
test-terminal-browser.mjs: test-terminal-browser 的行为与契约验证。
test-tv-interactions.mjs: test-tv-interactions 的行为与契约验证。
test-tv-navigation.mjs: test-tv-navigation 的行为与契约验证。
test-voice-browser.mjs: test-voice-browser 的行为与契约验证。
test-web-styles.mjs: test-web-styles 的行为与契约验证。
validate-photos-basemap.mjs: validate-photos-basemap 模块入口或运行脚本。
verify-pi-runtime.mjs: verify-pi-runtime 模块入口或运行脚本。
version-check.mjs: version-check 模块入口或运行脚本。
version-check.test.mjs: version-check 的行为与契约验证。
versioning.mjs: 公开 parseStableVersion, bumpVersion, compareStableVersions, readVersionState 等接口。
web-architecture.mjs: 检查 Web 领域与平台依赖，阻止 API 客户端反向导入公开入口、lib 与 config 反向导入界面。
web-architecture.test.mjs: 验证领域隔离、平台依赖、类型导入、转导出和动态导入的检查结果。
workspace-layout.test.mjs: workspace-layout 的行为与契约验证。
zip-legacy-security.test.mjs: zip-legacy-security 的行为与契约验证。
zod-security.test.mjs: zod-security 的行为与契约验证。
lib/: 领域服务与 API 适配器。

[PROTOCOL]: Update this header on change, then check AGENTS.md
