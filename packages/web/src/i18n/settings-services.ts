export const serviceSettingsEn = {
  proxy: {
    title: "System proxy",
    description: "Services use this proxy when their proxy option is enabled.",
    protocol: "Proxy protocol",
    host: "Proxy address",
    port: "Port",
    addressHint: "Use an address reachable from the NAS. localhost refers to the NAS itself.",
    saved: "Proxy settings saved."
  },
  audio: {
    serviceAddress: "Service address",
    addressHint: "Enter the CyberAudio HTTP/HTTPS base URL reachable from the NAS. localhost refers to the NAS itself. Leave blank to clear the configuration.",
    saved: "Audio settings saved.",
    loadFailed: "Unable to load Audio settings. Try again.",
    saveFailed: "Unable to save Audio settings. Your changes are kept; try again.",
    invalidAddress: "Enter an HTTP/HTTPS address without credentials, query parameters, or a fragment.",
    token: "API token", tokenConfigured: "Configured · leave blank to keep", tokenMissing: "Not configured",
    clearToken: "Clear token", tokenWillClear: "Token clears on save", reachable: "Service reachable", authenticated: "Token valid",
    ready: "Ready", notReady: "Not ready", untested: "Not tested", offline: "Offline", selectDevice: "Select a device",
    testService: "Test service & load voices", voiceInput: "Voice input", enabled: "Enable system voice channel",
    inputHint: "Browser recording works independently. Select a paired, trusted ATVV remote to also accept device input.",
    inputDevice: "Trusted input", maxSeconds: "Maximum recording (seconds)", deviceState: "Device connection", protocol: "Protocol",
    refreshDevices: "Refresh devices", testRecording: "Arm recording test", waitingRecording: "Waiting for remote…",
    recordingHint: "Hold the voice button, then release. This test transcribes the next recording only; it never sends text to Agent. Times out after 45 seconds.",
    sttLanguage: "Recognition language", ttsLanguage: "Reply language", autoLanguage: "Automatic", voice: "Voice",
    instructions: "Speaking instructions", speechEnabled: "Speak final voice-channel replies", output: "Reply output",
    outputDevice: "Device reply output", volume: "Volume", outputHint: "Device replies use this output without fallback. Browser replies and history play in the browser.",
    testSpeech: "Test speech output", stopSpeech: "Stop speech", speechTestDone: "Host speech playback completed. Confirm that you heard it.",
    voiceSession: "System voice session", approvalHint: "Approval required. Open voice history to review; speech cannot bypass approval.",
    sessionHint: "A persistent voice-only context. New recordings interrupt speech, not Agent tasks. Ordinary chat replies stay silent.",
    openHistory: "Open voice history", resetContext: "Reset context", resetHint: "Keep history and session identity, but start a new model context. Active work must finish first.",
    confirmReset: "Confirm context reset", contextReset: "Voice context reset; history retained.",
    saveBeforeTest: "Save changes before testing. Enabling requires a service, token, trusted input and explicit output.",
    testFailed: "Audio test failed. Check saved configuration, device diagnostics and service readiness.",
    stages: { transcribing: "Transcribing", queued: "Queued", agent: "Agent / approval", synthesizing: "Synthesizing", speaking: "Speaking", completed: "Completed", interrupted: "Speech interrupted", failed: "Failed" }
  },
  alerts: {
    saved: "Alert settings saved.",
    add: "Add",
    empty: "No entries configured.",
    enabled: "Enabled",
    disabled: "Disabled",
    confirmDelete: "Delete this alerting resource?",
    revisionConflict: "This resource changed elsewhere. Latest values were reloaded; review and try again.",
    memberCount: "{{count}} members",
    delivery: { succeeded: "Test email delivered.", failed: "Test email failed.", cancelled: "Test email cancelled.", pending: "Test email remains queued." },
    smtp: {
      title: "Email delivery", description: "SMTP credentials remain server-side and are never returned by the API.",
      enabled: "Enable SMTP delivery", host: "Host", port: "Port", security: "Security", username: "Username",
      password: "Password", passwordConfigured: "Credential configured", from: "From address",
      testRecipient: "Test recipient", sendTest: "Send test", testDisabled: "Enable and save SMTP before sending a test."
    },
    contacts: { title: "Contacts", description: "People who may receive alert deliveries.", name: "Name", email: "Email" },
    groups: { title: "Contact groups", description: "Resolve group membership when an escalation stage becomes due.", name: "Group name" },
    oncall: {
      title: "On-call schedules", description: "Weekly rotation in an IANA timezone, with temporary overrides.",
      name: "Schedule name", timezone: "IANA timezone", schedule: "Schedule", contact: "Contact",
      weekday: "Handoff weekday", handoffTime: "Handoff time", anchorDate: "Anchor date",
      startsAt: "Override starts", endsAt: "Override ends", reason: "Reason",
      addOverride: "Add override", overrideUntil: "Override until {{value}}",
      weekdays: { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" }
    },
    policies: {
      title: "Escalation policies", description: "Stages are resolved against current contacts, groups, or on-call ownership.",
      name: "Policy name", delay: "Delay from firing (seconds)", target: "Recipient target", stageCount: "{{count}} stages",
      stage: "Stage {{count}}", addStage: "Add stage", removeStage: "Remove stage",
      repeatInterval: "Repeat interval (seconds)", repeatCount: "Repeat count"
    },
    routing: {
      title: "Health routing", description: "In-app Health incidents always remain visible; email policies are optional.",
      warning: "Warning policy", critical: "Critical policy"
    },
    silences: { title: "Active and recent silences", description: "Silences keep state evaluation running while suppressing delivery." }
  },
  version: {
    buildIdentity: "Build identity",
    buildIdentityDescription: "Version and immutable source metadata for this running build.",
    metadataUnavailable: "Build metadata could not be loaded for this session.",
    commit: "Commit SHA",
    tag: "Git tag",
    branch: "Branch",
    builtAt: "Built at",
    workingTree: "Source state",
    copyCommit: "Copy full commit SHA",
    copied: "Commit SHA copied",
    copyFailed: "Could not copy commit SHA",
    sources: {
      release: "Release",
      ci: "CI",
      local: "Local",
      unknown: "Unknown"
    },
    dirty: {
      modified: "Modified",
      clean: "Clean"
    }
  },
  modelProvider: {
    profileTitle: "Provider Profile",
    profileDescription: "Primary routing information for third-party model calls.",
    provider: "Provider",
    baseUrl: "Base URL",
    model: "Model",
    credentialsTitle: "Credentials",
    credentialsDescription: "Stored secrets stay masked after save.",
    apiKey: "API key",
    clearApiKey: "Clear saved API key",
    apiKeyNote: "API responses only return whether a key is configured.",
    notSet: "Not set",
    notLoaded: "Not loaded",
    configuredPlaceholder: "Configured",
    notConfiguredPlaceholder: "Not configured",
    providers: {
      google: "Google",
      openai: "OpenAI",
      anthropic: "Anthropic",
      openrouter: "OpenRouter",
      local: "Local endpoint"
    }
  },
  indexer: {
    workersTitle: "Indexer workers",
    workersDescription: "Bound scanning and extraction work without interrupting tasks already running.",
    scanConcurrency: "Scan concurrency",
    extractionConcurrency: "Extraction concurrency",
    reconciliationMinutes: "Reconciliation interval (minutes)",
    commandTimeoutSeconds: "Extractor timeout (seconds)",
    limitsTitle: "Document limits",
    limitsDescription: "Cap source size, extracted text, PDF parsing, and OCR work.",
    textLimitMiB: "Extracted text limit (MiB)",
    documentLimitMiB: "Source document limit (MiB)",
    pdfPages: "PDF text pages",
    ocrPages: "OCR pages",
    storagePoolsTitle: "Storage pools",
    storagePoolsDescription: "OCR is used only for scanned PDFs with little embedded text.",
    ocr: "OCR",
    reindex: "Rebuild",
    reindexing: "Queueing",
    reindexQueued: "Full index rebuild queued.",
    statusTitle: "Indexer status",
    statusDescription: "Live daemon, watcher, queue, and content index state.",
    service: "Service",
    watcher: "Watcher",
    queue: "Queue",
    contentIndex: "Content index",
    queueSummary: "{{queued}} queued · {{running}} running · {{failed}} failed",
    contentIndexSummary: "{{ready}} / {{total}} ready",
    notLoaded: "Not loaded",
    saved: "Indexer settings saved",
    states: {
      ready: "Ready",
      stale: "Heartbeat stale",
      unavailable: "Unavailable",
      starting: "Starting",
      degraded: "Degraded",
      unsupported: "Unsupported"
    }
  },
  operations: {
    tasksTitle: "Scheduled tasks",
    tasksDescription: "System timers own the fixed schedule; manual runs use the same one-shot services.",
    healthSchedule: "Every 15 minutes",
    maintenanceSchedule: "Daily at 04:30",
    tasks: {
      health: "Health",
      maintenance: "Maintenance"
    },
    states: {
      never_run: "Never run",
      running: "Running",
      ready: "Ready",
      failed: "Failed",
      stale: "Stale"
    },
    runStates: {
      running: "Running",
      completed: "Completed",
      failed: "Failed",
      interrupted: "Interrupted"
    },
    lastSuccess: "Last success",
    lastDuration: "Last duration",
    never: "Never",
    runNow: "Run now",
    starting: "Starting",
    historyTitle: "Run history",
    historyDescription: "The five most recent health and maintenance runs.",
    tabs: {
      all: "All",
      health: "Health",
      maintenance: "Maintenance"
    },
    noHistory: "No operations have run yet.",
    inProgress: "In progress",
    polling: "Status refreshes automatically",
    refreshFailed: "Status refresh failed",
    loadFailed: "Could not load operations",
    runFailed: "Could not start operation",
    confirmTitle: "Run maintenance now?",
    confirmDescription: "This cleans old history and restore staging older than 7 days. It does not delete NAS or trash files.",
    confirmRun: "Run maintenance"
  }
} as const;

export const serviceSettingsZh = {
  proxy: {
    title: "系统代理",
    description: "各服务开启代理选项后使用此配置。",
    protocol: "代理协议",
    host: "代理地址",
    port: "端口",
    addressHint: "请填写 NAS 可访问的地址；localhost 指 NAS 本机。",
    saved: "代理设置已保存。"
  },
  audio: {
    serviceAddress: "服务地址",
    addressHint: "填写 NAS 可访问的 CyberAudio HTTP/HTTPS 基础地址；localhost 指 NAS 本机。留空可清除配置。",
    saved: "Audio 设置已保存。",
    loadFailed: "无法加载 Audio 设置，请重试。",
    saveFailed: "无法保存 Audio 设置，已保留修改，请重试。",
    invalidAddress: "请填写 HTTP/HTTPS 地址，不包含用户名、密码、查询参数或片段。",
    token: "API Token", tokenConfigured: "已配置 · 留空保留", tokenMissing: "尚未配置",
    clearToken: "清除 Token", tokenWillClear: "保存时清除 Token", reachable: "服务可达", authenticated: "Token 有效",
    ready: "就绪", notReady: "未就绪", untested: "尚未测试", offline: "离线", selectDevice: "选择设备",
    testService: "测试服务并读取音色", voiceInput: "语音输入", enabled: "启用系统语音通道",
    inputHint: "浏览器可独立录音。选择已配对、可信的 ATVV 遥控器后，也可接收设备输入。",
    inputDevice: "可信输入设备", maxSeconds: "录音上限（秒）", deviceState: "设备连接", protocol: "协议",
    refreshDevices: "刷新设备", testRecording: "准备录音测试", waitingRecording: "等待遥控器录音…",
    recordingHint: "按住语音键说话，松开结束。测试仅识别下一段录音，绝不投递 Agent；45 秒后超时。",
    sttLanguage: "识别语言", ttsLanguage: "回复语言", autoLanguage: "自动", voice: "音色",
    instructions: "朗读指令", speechEnabled: "播报语音通道的最终回复", output: "回复输出",
    outputDevice: "设备回复输出", volume: "音量", outputHint: "设备发起的回复使用此输出，离线不自动切换；浏览器回复和历史在浏览器播放。",
    testSpeech: "测试语音输出", stopSpeech: "停止播报", speechTestDone: "主机播放已完成，请确认是否实际听到声音。",
    voiceSession: "系统语音会话", approvalHint: "存在待审批操作，请打开语音历史审核；语音不能绕过审批。",
    sessionHint: "保留独立语音上下文。新录音打断播报，不取消 Agent 任务；普通文字聊天不自动出声。",
    openHistory: "打开语音历史", resetContext: "重置上下文", resetHint: "保留历史和会话 ID，重新开始模型上下文。需先结束活动任务。",
    confirmReset: "确认重置上下文", contextReset: "语音上下文已重置，历史保留。",
    saveBeforeTest: "修改后请先保存再测试。启用前需配置服务、Token、可信输入和明确的输出设备。",
    testFailed: "音频测试失败，请检查已保存配置、设备诊断及服务就绪状态。",
    stages: { transcribing: "识别中", queued: "排队中", agent: "Agent / 审批", synthesizing: "合成中", speaking: "播报中", completed: "已完成", interrupted: "播报已打断", failed: "失败" }
  },
  alerts: {
    saved: "告警设置已保存。",
    add: "添加",
    empty: "尚未配置条目。",
    enabled: "已启用",
    disabled: "已停用",
    confirmDelete: "确认删除此告警资源？",
    revisionConflict: "该资源已被其他操作修改。已重新加载最新值，请确认后重试。",
    memberCount: "{{count}} 个成员",
    delivery: { succeeded: "测试邮件已送达。", failed: "测试邮件发送失败。", cancelled: "测试邮件已取消。", pending: "测试邮件仍在队列中。" },
    smtp: {
      title: "邮件投递", description: "SMTP 凭据只保存在服务端，API 不会返回密码。",
      enabled: "启用 SMTP 投递", host: "主机", port: "端口", security: "安全模式", username: "用户名",
      password: "密码", passwordConfigured: "凭据已配置", from: "发件地址",
      testRecipient: "测试收件人", sendTest: "发送测试", testDisabled: "请先启用并保存 SMTP，再发送测试邮件。"
    },
    contacts: { title: "联系人", description: "可接收告警邮件的人员。", name: "名称", email: "邮箱" },
    groups: { title: "联系人组", description: "升级阶段到期时解析当前组成员。", name: "组名称" },
    oncall: {
      title: "值班计划", description: "按 IANA 时区每周轮换，并支持临时 override。",
      name: "计划名称", timezone: "IANA 时区", schedule: "值班计划", contact: "联系人",
      weekday: "交接星期", handoffTime: "交接时间", anchorDate: "锚点日期",
      startsAt: "Override 开始", endsAt: "Override 结束", reason: "原因",
      addOverride: "添加 override", overrideUntil: "Override 至 {{value}}",
      weekdays: { monday: "星期一", tuesday: "星期二", wednesday: "星期三", thursday: "星期四", friday: "星期五", saturday: "星期六", sunday: "星期日" }
    },
    policies: {
      title: "升级策略", description: "阶段到期时解析当前联系人、组或值班人。",
      name: "策略名称", delay: "相对触发延迟（秒）", target: "收件目标", stageCount: "{{count}} 个阶段",
      stage: "阶段 {{count}}", addStage: "添加阶段", removeStage: "移除阶段",
      repeatInterval: "重复间隔（秒）", repeatCount: "重复次数"
    },
    routing: {
      title: "健康告警路由", description: "Health 事件始终在站内可见，邮件策略可选。",
      warning: "警告策略", critical: "严重策略"
    },
    silences: { title: "当前与近期静默", description: "静默期间继续求值状态，但不发送邮件。" }
  },
  version: {
    buildIdentity: "构建身份",
    buildIdentityDescription: "当前运行构建的版本和不可变源码元数据。",
    metadataUnavailable: "本次会话无法加载构建元数据。",
    commit: "提交 SHA",
    tag: "Git tag",
    branch: "分支",
    builtAt: "构建时间",
    workingTree: "源码状态",
    copyCommit: "复制完整提交 SHA",
    copied: "已复制提交 SHA",
    copyFailed: "无法复制提交 SHA",
    sources: {
      release: "正式发布",
      ci: "CI",
      local: "本地构建",
      unknown: "未知"
    },
    dirty: {
      modified: "包含未提交修改",
      clean: "干净"
    }
  },
  modelProvider: {
    profileTitle: "Provider 配置",
    profileDescription: "第三方模型调用的主要路由信息。",
    provider: "Provider",
    baseUrl: "Base URL",
    model: "模型",
    credentialsTitle: "凭据",
    credentialsDescription: "保存后密钥保持隐藏。",
    apiKey: "API key",
    clearApiKey: "清除已保存 API key",
    apiKeyNote: "API 响应只返回是否已配置 key。",
    notSet: "未设置",
    notLoaded: "未加载",
    configuredPlaceholder: "已配置",
    notConfiguredPlaceholder: "未配置",
    providers: {
      google: "Google",
      openai: "OpenAI",
      anthropic: "Anthropic",
      openrouter: "OpenRouter",
      local: "本地端点"
    }
  },
  indexer: {
    workersTitle: "索引任务",
    workersDescription: "限制扫描与提取并发，已经运行的任务不会被中断。",
    scanConcurrency: "扫描并发数",
    extractionConcurrency: "提取并发数",
    reconciliationMinutes: "全量校准间隔（分钟）",
    commandTimeoutSeconds: "提取命令超时（秒）",
    limitsTitle: "文档限制",
    limitsDescription: "限制源文档、正文、PDF 解析和 OCR 的工作量。",
    textLimitMiB: "正文上限（MiB）",
    documentLimitMiB: "源文档上限（MiB）",
    pdfPages: "PDF 文本页数",
    ocrPages: "OCR 页数",
    storagePoolsTitle: "存储池",
    storagePoolsDescription: "OCR 仅用于内嵌文本不足的扫描型 PDF。",
    ocr: "OCR",
    reindex: "全量重建",
    reindexing: "正在排队",
    reindexQueued: "已加入全量索引重建队列。",
    statusTitle: "索引状态",
    statusDescription: "常驻服务、文件监控、任务队列和正文索引状态。",
    service: "服务",
    watcher: "文件监控",
    queue: "队列",
    contentIndex: "正文索引",
    queueSummary: "{{queued}} 等待 · {{running}} 运行 · {{failed}} 失败",
    contentIndexSummary: "{{ready}} / {{total}} 个存储池就绪",
    notLoaded: "未加载",
    saved: "索引设置已保存",
    states: {
      ready: "正常",
      stale: "心跳延迟",
      unavailable: "不可用",
      starting: "启动中",
      degraded: "降级",
      unsupported: "不支持"
    }
  },
  operations: {
    tasksTitle: "定时任务",
    tasksDescription: "固定计划由 systemd timer 管理，手动运行使用相同的 one-shot 服务。",
    healthSchedule: "每 15 分钟",
    maintenanceSchedule: "每天 04:30",
    tasks: {
      health: "健康检查",
      maintenance: "维护"
    },
    states: {
      never_run: "从未运行",
      running: "运行中",
      ready: "正常",
      failed: "失败",
      stale: "已过期"
    },
    runStates: {
      running: "运行中",
      completed: "已完成",
      failed: "失败",
      interrupted: "已中断"
    },
    lastSuccess: "最近成功",
    lastDuration: "最近耗时",
    never: "从未",
    runNow: "立即运行",
    starting: "正在启动",
    historyTitle: "运行历史",
    historyDescription: "最近 5 条健康检查和维护记录。",
    tabs: {
      all: "全部",
      health: "健康检查",
      maintenance: "维护"
    },
    noHistory: "暂无运维运行记录。",
    inProgress: "进行中",
    polling: "状态会自动刷新",
    refreshFailed: "状态刷新失败",
    loadFailed: "无法加载运维状态",
    runFailed: "无法启动运维任务",
    confirmTitle: "立即运行维护？",
    confirmDescription: "维护会清理旧历史和超过 7 天的 restore staging，不会删除 NAS 或回收站文件。",
    confirmRun: "运行维护"
  }
} as const;
