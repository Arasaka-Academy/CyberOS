export const managementEn = {
  previewMode: "Static preview",
  layout: {
    edit: "Edit layout",
    done: "Done",
    reset: "Reset layout",
    mobileReadOnly: "Layout editing is available when this panel is at least 620 px wide.",
    dragHandle: "Move or resize {{title}}",
    keyboardInstructions: "Use arrow keys to move this widget. Hold Shift while using arrow keys to resize it.",
    moved: "Moved {{title}}.",
    resized: "Resized {{title}}."
  },
  actions: {
    label: "Management actions",
    disabledReason: "Backend integration is not connected yet.",
    start: "Start",
    stop: "Stop",
    forceStop: "Force stop",
    restart: "Restart",
    reset: "Hard reset",
    deploy: "Deploy",
    pull: "Pull",
    remove: "Remove",
    pause: "Pause",
    snapshot: "Snapshot",
    console: "Console",
    openConsole: "Open console",
    logs: "Logs",
    resume: "Resume",
    configure: "Configure",
    createPool: "Create pool",
    deletePool: "Delete pool",
    systemIntegrationRequired: "System integration is read-only in this release."
  },
  columns: {
    name: "Name",
    status: "Status",
    cpu: "CPU",
    memory: "Memory",
    network: "Network",
    actions: "Actions"
  },
  states: {
    running: "Running",
    degraded: "Degraded",
    paused: "Paused",
    exited: "Exited",
    healthy: "Healthy",
    attention: "Attention",
    staged: "Staged",
    suspended: "Suspended",
    stopped: "Stopped",
    ready: "Ready",
    offline: "Offline"
  },
  gauges: {
    cpu: "CPU load",
    memory: "Memory",
    network: "Network I/O",
    storage: "Storage I/O",
    snapshots: "Snapshot growth"
  },
  values: {
    readOnly: "Read-only"
  }
} as const;

export const sharesEn = {
  eyebrow: "Sharing",
  title: "Shares",
  description: "Manage SMB, WebDAV, FTP, NFS, and DLNA publishing for directories inside storage pools.",
  commandTitle: "Host sharing",
  loading: "Loading share settings and service state.",
  configurationUnavailable: "Share configuration is temporarily unavailable. Refresh the panel and check host services.",
  readyDetail: "Share settings are enabled and host services report healthy status.",
  partialDetail: "Share settings are enabled, but one or more host services need attention.",
  disabledDetail: "Global publishing is disabled. Saved shares are kept; enable publishing in Settings.",
  notSaved: "Not saved",
  noStoragePools: "No storage pools",
  noShares: "No shared directories are configured.",
  untitledShare: "Untitled share",
  addShare: "Add share",
  removeShare: "Remove share",
  protocolsTitle: "Protocols",
  saved: "Share configuration saved. Check Services for live status.",
  conflict: "Share settings changed. Close this dialog, refresh, and try again.",
  ftpLimit: "Only one FTP share can be enabled at a time.",
  deleteConfirm: "Remove {{name}} from sharing? Files on disk will be kept.",
  servicesTitle: "Services",
  servicesDescription: "Host service state for each supported sharing protocol.",
  directoriesTitle: "Shared directories",
  directoriesDescription: "Manage directories independently inside each protocol.",
  enabledShares: "{{count}} enabled",
  states: {
    enabled: "Enabled",
    disabled: "Disabled"
  },
  serviceStates: {
    disabled: "Disabled",
    active: "Active",
    inactive: "Inactive",
    failed: "Failed",
    unknown: "Unknown"
  },
  protocolLabels: {
    smb: "SMB",
    webdav: "WebDAV",
    ftp: "FTP",
    nfs: "NFS",
    dlna: "DLNA"
  },
  mediaTypes: {
    audio: "Audio",
    video: "Video",
    pictures: "Pictures"
  },
  fields: {
    shareName: "Name",
    shareId: "ID",
    root: "storage pool",
    path: "Relative path",
    description: "Description",
    readOnly: "Read-only",
    browseable: "Browseable",
    allowGuest: "Guest access",
    port: "Port",
    pathPrefix: "Path prefix",
    passiveStart: "Passive start",
    passiveEnd: "Passive end",
    allowedCidrs: "Allowed CIDRs",
    rootSquash: "Root squash",
    friendlyName: "Friendly name",
    bindInterface: "Bind interface",
    bindAddress: "Bind address",
    mediaTypes: "Media types"
  },
  facts: {
    account: "Account",
    password: "Password",
    updated: "Updated"
  },
  metrics: {
    shares: "Shares",
    sharesDetail: "Configured share records",
    protocols: "Protocols",
    protocolsDetail: "Enabled protocol bindings",
    authenticated: "Authenticated",
    authenticatedDetail: "SMB, WebDAV, or FTP logins",
    issues: "Issues",
    issuesDetail: "Service collection warnings"
  },
  errors: {
    noSession: "Open an agent session before requesting share changes."
  },
  validation: {
    noStoragePools: "No storage pools are configured.",
    invalidUsername: "Share account username must be lowercase and system-safe.",
    missingPassword: "Set a password before enabling authenticated SMB, WebDAV, or FTP.",
    invalidId: "{{share}} has an invalid ID.",
    duplicateId: "{{share}} duplicates another share ID.",
    missingStoragePool: "{{share}} needs a storage pool.",
    missingPath: "{{share}} needs a relative path.",
    absolutePath: "{{share}} must use a path relative to its storage pool.",
    escapingPath: "{{share}} cannot contain parent-directory traversal.",
    invalidWebDavPort: "{{share}} has an invalid WebDAV port.",
    invalidFtpPort: "{{share}} has an invalid FTP port.",
    invalidFtpPassiveRange: "{{share}} has an invalid FTP passive range.",
    multipleFtp: "Only one FTP share can be enabled at a time.",
    nfsMissingCidrs: "{{share}} needs at least one NFS CIDR.",
    invalidNfsCidr: "{{share}} has an invalid NFS CIDR: {{value}}.",
    dlnaMissingBind: "{{share}} needs a DLNA bind interface or address.",
    dlnaMissingMediaTypes: "{{share}} needs at least one DLNA media type."
  }
} as const;

export const managementZh = {
  previewMode: "静态预览",
  layout: {
    edit: "编辑布局",
    done: "完成",
    reset: "恢复默认布局",
    mobileReadOnly: "面板宽度达到 620 像素后才可编辑布局。",
    dragHandle: "移动或缩放 {{title}}",
    keyboardInstructions: "使用方向键移动组件；按住 Shift 并使用方向键可缩放组件。",
    moved: "已移动 {{title}}。",
    resized: "已缩放 {{title}}。"
  },
  actions: {
    label: "管理操作",
    disabledReason: "后端集成尚未接入。",
    start: "启动",
    stop: "停止",
    forceStop: "强制停止",
    restart: "重启",
    reset: "强制重置",
    deploy: "部署",
    pull: "拉取",
    remove: "移除",
    pause: "暂停",
    snapshot: "快照",
    console: "控制台",
    openConsole: "打开控制台",
    logs: "日志",
    resume: "恢复",
    configure: "配置",
    createPool: "创建池",
    deletePool: "删除池",
    systemIntegrationRequired: "此版本的系统集成为只读。"
  },
  columns: {
    name: "名称",
    status: "状态",
    cpu: "CPU",
    memory: "内存",
    network: "网络",
    actions: "操作"
  },
  states: {
    running: "运行中",
    degraded: "降级",
    paused: "暂停",
    exited: "已退出",
    healthy: "健康",
    attention: "需关注",
    staged: "已暂存",
    suspended: "挂起",
    stopped: "已停止",
    ready: "就绪",
    offline: "离线"
  },
  gauges: {
    cpu: "CPU 负载",
    memory: "内存",
    network: "网络 I/O",
    storage: "存储 I/O",
    snapshots: "快照增长"
  },
  values: {
    readOnly: "只读"
  }
} as const;

export const sharesZh = {
  eyebrow: "共享",
  title: "共享",
  description: "管理 storage pool 内目录的 SMB、WebDAV、FTP、NFS 和 DLNA 发布。",
  commandTitle: "宿主共享",
  loading: "正在加载共享设置和服务状态。",
  configurationUnavailable: "共享配置暂时不可用，请刷新面板并检查宿主机服务。",
  readyDetail: "共享设置已启用，宿主服务状态正常。",
  partialDetail: "共享设置已启用，但一个或多个宿主服务需要处理。",
  disabledDetail: "全局共享发布已关闭，已保存的共享会保留；可在设置中启用。",
  notSaved: "未保存",
  noStoragePools: "没有 storage pool",
  noShares: "尚未配置共享目录。",
  untitledShare: "未命名共享",
  addShare: "添加共享",
  removeShare: "移除共享",
  protocolsTitle: "协议",
  saved: "共享配置已保存，请在服务总览查看实际运行状态。",
  conflict: "共享配置已变化，请关闭弹窗、刷新后重试。",
  ftpLimit: "同时只能启用一个 FTP 共享。",
  deleteConfirm: "移除共享「{{name}}」？磁盘上的文件会保留。",
  servicesTitle: "服务",
  servicesDescription: "每个共享协议对应的宿主服务状态。",
  directoriesTitle: "共享目录",
  directoriesDescription: "在各协议内独立管理存储池中的共享目录。",
  enabledShares: "已启用 {{count}} 个",
  states: {
    enabled: "已启用",
    disabled: "已禁用"
  },
  serviceStates: {
    disabled: "已禁用",
    active: "运行中",
    inactive: "未运行",
    failed: "失败",
    unknown: "未知"
  },
  protocolLabels: {
    smb: "SMB",
    webdav: "WebDAV",
    ftp: "FTP",
    nfs: "NFS",
    dlna: "DLNA"
  },
  mediaTypes: {
    audio: "音频",
    video: "视频",
    pictures: "图片"
  },
  fields: {
    shareName: "名称",
    shareId: "ID",
    root: "storage pool",
    path: "相对路径",
    description: "描述",
    readOnly: "只读",
    browseable: "可浏览",
    allowGuest: "访客访问",
    port: "端口",
    pathPrefix: "路径前缀",
    passiveStart: "Passive 起始",
    passiveEnd: "Passive 结束",
    allowedCidrs: "允许 CIDR",
    rootSquash: "Root squash",
    friendlyName: "显示名称",
    bindInterface: "绑定接口",
    bindAddress: "绑定地址",
    mediaTypes: "媒体类型"
  },
  facts: {
    account: "账号",
    password: "密码",
    updated: "更新"
  },
  metrics: {
    shares: "共享",
    sharesDetail: "已配置共享记录",
    protocols: "协议",
    protocolsDetail: "已启用协议绑定",
    authenticated: "认证",
    authenticatedDetail: "SMB、WebDAV 或 FTP 登录",
    issues: "问题",
    issuesDetail: "服务采集告警"
  },
  errors: {
    noSession: "请先打开一个 agent 会话，再请求共享变更。"
  },
  validation: {
    noStoragePools: "尚未配置 storage pool。",
    invalidUsername: "共享账号用户名必须是小写且适合作为系统用户。",
    missingPassword: "启用认证式 SMB、WebDAV 或 FTP 前需要设置密码。",
    invalidId: "{{share}} 的 ID 无效。",
    duplicateId: "{{share}} 与其他共享 ID 重复。",
    missingStoragePool: "{{share}} 需要选择 storage pool。",
    missingPath: "{{share}} 需要填写相对路径。",
    absolutePath: "{{share}} 必须使用相对 storage pool 的路径。",
    escapingPath: "{{share}} 不能包含上级目录穿越。",
    invalidWebDavPort: "{{share}} 的 WebDAV 端口无效。",
    invalidFtpPort: "{{share}} 的 FTP 端口无效。",
    invalidFtpPassiveRange: "{{share}} 的 FTP passive 范围无效。",
    multipleFtp: "同一时间只能启用一个 FTP 共享。",
    nfsMissingCidrs: "{{share}} 至少需要一个 NFS CIDR。",
    invalidNfsCidr: "{{share}} 的 NFS CIDR 无效：{{value}}。",
    dlnaMissingBind: "{{share}} 需要填写 DLNA 绑定接口或地址。",
    dlnaMissingMediaTypes: "{{share}} 至少需要一种 DLNA 媒体类型。"
  }
} as const;
