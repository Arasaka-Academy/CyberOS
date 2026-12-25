export const voiceEn = {
  title: "Voice", history: "Voice conversation history", fullSession: "Open full conversation", settings: "Audio settings",
  newMessages: "New messages", you: "You", loading: "Loading…", older: "Earlier conversations", retry: "Retry",
  loadFailed: "History connection interrupted.", emptyTitle: "A conversation, in your voice", emptyBody: "Speak here or use StickS3. Your conversations and audio stay together.",
  play: "Play audio", pause: "Pause audio", seek: "Audio position", noAudio: "No audio", audioFailed: "Audio unavailable. Try again.",
  incompleteAudio: "Audio may be incomplete", audioUnavailable: "Audio unavailable", noTranscript: "No transcript", transcribing: "Transcribing…",
  synthesizing: "Preparing reply audio…", approval: "Go to approval", playReply: "Click to play reply", replyFailed: "Reply interrupted or failed. Open the full conversation for details.",
  transcriptionFailed: "Transcription failed. No Agent task was created.",
  startRecording: "Start recording", stopRecording: "Stop", preview: "Preview before sending", rerecord: "Record again", send: "Send",
  requesting: "Waiting for microphone…", sendFailed: "Not sent. Your recording is saved here; try sending again.",
  enableHint: "Enable the voice channel in Audio settings.", configureHint: "Configure CyberAudio in Audio settings.", recordHint: "Up to {{seconds}} seconds · Preview before sending",
  states: { connecting: "Connecting", disabled: "Disabled", unconfigured: "Service not configured", approval: "Awaiting approval", processing: "Processing", offline: "Device offline · Browser ready", ready: "Ready", recording: "Recording", uploading: "Uploading…" },
  turnStates: { queued: "Waiting for Agent…", agent: "Agent is working…", synthesizing: "Preparing reply audio…", speaking: "Replying…", transcribing: "Transcribing…", completed: "Completed", interrupted: "Interrupted", failed: "Failed" },
  sources: { browser: "Browser", device: "StickS3" },
  errors: { insecure: "Microphone requires HTTPS. Open CyberOS using its Tailscale HTTPS address.", unsupported: "Recording is unavailable in this browser.", permission: "Microphone access denied. Allow access in browser settings and try again.", recordingFailed: "Could not record. Check your microphone and try again." }
} as const;

export const mobileEn = {
  home: "Home screen", apps: "Apps", dock: "Favorite apps", agent: "Agent", settings: "Settings",
  tagline: "PERSONAL OS FOR THE CYBER ERA",
  back: "Back", more: "More actions", sessions: "Conversations", select: "Select files", done: "Done",
  settingsDescription: "System preferences and services.",
  connection: { connecting: "Connecting", online: "Connected", offline: "Disconnected" }
} as const;

export const commonEn = {
  common: {
    appName: "CyberOS",
    root: "root",
    dash: "-",
    yes: "Yes",
    no: "No",
    helpFor: "About {{label}}",
    actions: {
      approve: "Approve",
      retry: "Retry",
      done: "Done",
      cancel: "Cancel",
      close: "Close",
      closeSettings: "Close settings",
      dismissNotification: "Dismiss notification",
      reject: "Reject",
      rollback: "Rollback",
      save: "Save",
      edit: "Edit",
      update: "Update",
      delete: "Delete",
      clear: "Clear",
      saveChanges: "Save Changes",
      saving: "Saving",
      send: "Send",
      stop: "Stop",
      refresh: "Refresh",
      up: "Up",
      homeDirectory: "Home directory",
      newAgent: "New agent",
      systemSettings: "System settings",
      resizePanes: "Resize panes",
      removePath: "Remove attached path"
    },
    states: {
      configured: "Configured",
      loading: "Loading",
      local: "Local",
      missing: "Missing",
      needsKey: "Needs key",
      ready: "Ready",
      unavailable: "Unavailable",
      unknown: "Unknown"
    },
    language: {
      system: "System default",
      english: "English",
      chineseSimplified: "Simplified Chinese"
    }
  },
  tv: {
    viewDetails: "View details", episodes: "Episodes", applyFilters: "Apply", pause: "Pause",
    fileName: "File name", filePath: "Path", trackDetails: "Tracks", titleCount: "{{count}} titles",
    pinyinHint: "Type pinyin to choose a word", englishHint: "English / numbers",
    keyboardHint: "Arrow keys to navigate · OK to select", searchHint: "Use the on-screen keyboard or a physical keyboard.",
    library: "Library",
    search: "Search",
    searchPlaceholder: "Search movies and series",
    searchResults: "Search results",
    closeSearch: "Close search",
    clearSearch: "Clear search",
    continueWatching: "Continue watching",
    recentlyAdded: "Recently added",
    movies: "Movies",
    series: "Series",
    play: "Play",
    open: "Open",
    resume: "Resume",
    back: "Back",
    season: "Season {{number}}",
    episode: "Episode {{number}}",
    minutes: "{{count}} min",
    loading: "Loading library",
    emptyTitle: "No movies or series yet",
    emptyBody: "Add a media source from CyberOS settings.",
    unavailableTitle: "Library unavailable",
    unavailableBody: "Check the API and media source, then try again.",
    noResults: "No matching titles",
    playing: "Starting playback",
    playFailed: "Playback could not start",
    keyboard: "On-screen keyboard",
    keyboardSpace: "Select",
    keyboardDelete: "Delete",
    keyboardLanguage: "Chinese / English",
    chineseInput: "Chinese",
    englishInput: "English",
    candidates: "Pinyin candidates",
    previousCandidates: "Previous candidates",
    nextCandidates: "Next candidates",
    loadingInput: "Loading input dictionary",
    inputFailed: "Input dictionary unavailable",
    searching: "Searching",
    searchFailed: "Search failed. Try again.",
    filtersFailed: "Filters unavailable.",
    loadingFilters: "Loading filters…",
    fileDetails: "File details",
    retry: "Retry",
    space: "Space",
    gamepad: {
      connected: "Gamepad connected",
      disconnected: "Gamepad disconnected"
    }
  },
  notifications: {
    errorTitle: "Error",
    successTitle: "Success",
    warningTitle: "Attention",
    operationSucceeded: "Operation completed.",
    operationRejected: "Operation was rejected.",
    center: {
      eyebrow: "Operations",
      title: "Notifications",
      open: "Open notifications",
      openWithCount: "Open notifications, {{count}} unread",
      markAllRead: "Mark all as read",
      unreadCount: "{{count}} unread",
      loading: "Loading notifications",
      emptyTitle: "No operation notifications",
      emptyBody: "File and system operations will appear here.",
      tabs: {
        label: "Notification type",
        operations: "Operations",
        bluetooth: "Bluetooth",
        alerts: "Alerts"
      },
      bluetooth: {
        emptyTitle: "No Bluetooth transfers",
        emptyBody: "Bluetooth sends and received files will appear here."
      },
      alerts: {
        emptyTitle: "No alert incidents",
        emptyBody: "Monitoring and health incidents will appear here.",
        acknowledge: "Acknowledge",
        occurrences: "{{count}} occurrences",
        statuses: { firing: "Firing", resolved: "Resolved" },
        severity: { warning: "Warning", critical: "Critical" }
      },
      itemTitle: "{{kind}} · {{status}}",
      kinds: {
        file: "Files",
        docker: "Docker",
        vm: "Virtual machine",
        storage: "Storage",
        share: "Shares",
        media: "Media"
      },
      statuses: {
        pending_approval: "Waiting for approval",
        running: "In progress",
        succeeded: "Completed",
        failed: "Failed",
        rejected: "Rejected",
        cancelled: "Cancelled"
      }
    }
  },
  power: {
    open: "Power controls",
    menuEyebrow: "System",
    menuTitle: "Power",
    menuBody: "Choose how this device should stop.",
    reboot: "Restart",
    rebootDescription: "Stop services cleanly, then start the device again.",
    shutdown: "Shut down",
    shutdownDescription: "Stop services cleanly, then power off the device.",
    confirmEyebrow: "Confirm power action",
    back: "Back",
    confirm: {
      reboot: {
        title: "Restart this device?",
        body: "CyberOS will ask systemd to stop services and unmount filesystems before restarting.",
        action: "Restart now"
      },
      shutdown: {
        title: "Shut down this device?",
        body: "CyberOS will ask systemd to stop services and unmount filesystems before powering off.",
        action: "Shut down now"
      },
      safetyNote: "Active work will be interrupted. Wait for important transfers and writes to finish."
    },
    requesting: {
      reboot: "Requesting restart",
      shutdown: "Requesting shutdown"
    },
    accepted: {
      reboot: "Restart requested. This page will disconnect shortly.",
      shutdown: "Shutdown requested. This page will disconnect shortly."
    }
  },
  status: {
    starting: "Starting",
    offline: "Offline",
    loading: "Loading",
    error: "Error",
    ready: "Ready",
    "agent-running": "Agent running",
    reconnecting: "Reconnecting",
    "creating-agent": "Creating agent",
    searching: "Searching",
    queued: "Queued",
    cancelling: "Cancelling",
    cancelled: "Cancelled",
    applying: "Applying",
    rejecting: "Rejecting",
    restoring: "Restoring",
    "rolling-back": "Rolling back"
  }
} as const;

export const voiceZh = {
  title: "语音", history: "语音对话历史", fullSession: "打开完整会话", settings: "Audio 设置",
  newMessages: "有新消息", you: "你", loading: "加载中…", older: "更早的对话", retry: "重试",
  loadFailed: "历史连接中断。", emptyTitle: "用声音，开始对话", emptyBody: "在这里说话，或使用 StickS3。文字与声音，保存在同一段对话里。",
  play: "播放语音", pause: "暂停语音", seek: "语音播放进度", noAudio: "无音频", audioFailed: "音频不可用，请重试。",
  incompleteAudio: "音频可能不完整", audioUnavailable: "音频不可用", noTranscript: "无转写文字", transcribing: "正在识别…",
  synthesizing: "正在生成回复语音…", approval: "前往审批", playReply: "点击播放回复", replyFailed: "回复中断或失败，可打开完整会话查看。",
  transcriptionFailed: "识别失败，未创建 Agent 任务。",
  startRecording: "开始录音", stopRecording: "停止", preview: "试听后发送", rerecord: "重录", send: "发送",
  requesting: "等待麦克风授权…", sendFailed: "发送未成功，录音已保留，请重试。",
  enableHint: "请在 Audio 设置中启用语音通道。", configureHint: "请在 Audio 设置中配置 CyberAudio。", recordHint: "最长 {{seconds}} 秒 · 试听后发送",
  states: { connecting: "连接中", disabled: "未启用", unconfigured: "服务未配置", approval: "待审批", processing: "处理中", offline: "设备离线 · 浏览器可用", ready: "就绪", recording: "录音中", uploading: "上传中…" },
  turnStates: { queued: "等待 Agent…", agent: "Agent 处理中…", synthesizing: "正在生成回复语音…", speaking: "正在回复…", transcribing: "正在识别…", completed: "已完成", interrupted: "已中断", failed: "失败" },
  sources: { browser: "浏览器", device: "StickS3" },
  errors: { insecure: "麦克风需要 HTTPS，请使用 CyberOS 的 Tailscale HTTPS 地址打开。", unsupported: "当前浏览器不支持录音。", permission: "麦克风权限被拒绝，请在浏览器设置中允许后重试。", recordingFailed: "录音失败，请检查麦克风后重试。" }
} as const;

export const mobileZh = {
  home: "主屏", apps: "应用", dock: "常用应用", agent: "Agent", settings: "设置",
  tagline: "赛博时代的个人操作系统",
  back: "返回", more: "更多操作", sessions: "会话", select: "选择文件", done: "完成",
  settingsDescription: "系统偏好与服务配置。",
  connection: { connecting: "正在连接", online: "已连接", offline: "连接已断开" }
} as const;

export const commonZh = {
  common: {
    appName: "CyberOS",
    root: "根目录",
    dash: "-",
    yes: "是",
    no: "否",
    helpFor: "{{label}}的提示",
    actions: {
      approve: "批准",
      retry: "重试",
      done: "完成",
      cancel: "取消",
      close: "关闭",
      closeSettings: "关闭设置",
      dismissNotification: "关闭通知",
      reject: "拒绝",
      rollback: "回滚",
      save: "保存",
      edit: "编辑",
      update: "更新",
      delete: "删除",
      clear: "清除",
      saveChanges: "保存更改",
      saving: "保存中",
      send: "发送",
      stop: "停止",
      refresh: "刷新",
      up: "上一级",
      homeDirectory: "主目录",
      newAgent: "新建 agent",
      systemSettings: "系统设置",
      resizePanes: "调整面板宽度",
      removePath: "移除已附加路径"
    },
    states: {
      configured: "已配置",
      loading: "加载中",
      local: "本地",
      missing: "缺失",
      needsKey: "需要密钥",
      ready: "就绪",
      unavailable: "不可用",
      unknown: "未知"
    },
    language: {
      system: "跟随系统",
      english: "English",
      chineseSimplified: "简体中文"
    }
  },
  tv: {
    viewDetails: "查看详情", episodes: "选集", applyFilters: "应用", pause: "暂停",
    fileName: "文件名", filePath: "路径", trackDetails: "轨道参数", titleCount: "{{count}} 部作品",
    pinyinHint: "输入拼音，选择候选词", englishHint: "英文 / 数字",
    keyboardHint: "方向键移动 · 确定键选择", searchHint: "使用屏幕键盘或实体键盘输入。",
    library: "媒体库",
    search: "搜索",
    searchPlaceholder: "搜索电影和剧集",
    searchResults: "搜索结果",
    closeSearch: "关闭搜索",
    clearSearch: "清空搜索",
    continueWatching: "继续观看",
    recentlyAdded: "最近添加",
    movies: "电影",
    series: "剧集",
    play: "播放",
    open: "打开",
    resume: "继续播放",
    back: "返回",
    season: "第 {{number}} 季",
    episode: "第 {{number}} 集",
    minutes: "{{count}} 分钟",
    loading: "正在加载媒体库",
    emptyTitle: "还没有电影或剧集",
    emptyBody: "请在 CyberOS 设置中添加媒体来源。",
    unavailableTitle: "媒体库不可用",
    unavailableBody: "请检查 API 和媒体来源后重试。",
    noResults: "没有匹配的内容",
    playing: "正在开始播放",
    playFailed: "无法开始播放",
    keyboard: "屏幕键盘",
    keyboardSpace: "选词",
    keyboardDelete: "删除",
    keyboardLanguage: "中 / 英",
    chineseInput: "中文",
    englishInput: "英文",
    candidates: "拼音候选词",
    previousCandidates: "上一页候选词",
    nextCandidates: "下一页候选词",
    loadingInput: "正在加载输入词库",
    inputFailed: "输入词库加载失败",
    searching: "正在搜索",
    searchFailed: "搜索失败，请重试。",
    filtersFailed: "筛选项加载失败。",
    loadingFilters: "正在加载筛选项…",
    fileDetails: "文件详情",
    retry: "重试",
    space: "空格",
    gamepad: {
      connected: "手柄已连接",
      disconnected: "手柄已断开"
    }
  },
  notifications: {
    errorTitle: "错误",
    successTitle: "操作成功",
    warningTitle: "注意",
    operationSucceeded: "操作已完成。",
    operationRejected: "操作已拒绝。",
    center: {
      eyebrow: "操作",
      title: "通知",
      open: "打开通知",
      openWithCount: "打开通知，{{count}} 条未读",
      markAllRead: "全部标为已读",
      unreadCount: "{{count}} 条未读",
      loading: "正在加载通知",
      emptyTitle: "暂无操作通知",
      emptyBody: "文件和系统操作会显示在这里。",
      tabs: {
        label: "通知类型",
        operations: "操作",
        bluetooth: "蓝牙传输",
        alerts: "告警"
      },
      bluetooth: {
        emptyTitle: "暂无蓝牙传输",
        emptyBody: "蓝牙发送和接收的文件会显示在这里。"
      },
      alerts: {
        emptyTitle: "暂无告警事件",
        emptyBody: "监控和健康事件会显示在这里。",
        acknowledge: "确认",
        occurrences: "发生 {{count}} 次",
        statuses: { firing: "告警中", resolved: "已恢复" },
        severity: { warning: "警告", critical: "严重" }
      },
      itemTitle: "{{kind}} · {{status}}",
      kinds: {
        file: "文件",
        docker: "Docker",
        vm: "虚拟机",
        storage: "存储",
        share: "共享",
        media: "媒体"
      },
      statuses: {
        pending_approval: "等待审批",
        running: "执行中",
        succeeded: "已完成",
        failed: "失败",
        rejected: "已拒绝",
        cancelled: "已取消"
      }
    }
  },
  power: {
    open: "电源控制",
    menuEyebrow: "系统",
    menuTitle: "电源",
    menuBody: "选择设备的停止方式。",
    reboot: "重启",
    rebootDescription: "正常停止服务后重新启动设备。",
    shutdown: "关机",
    shutdownDescription: "正常停止服务后关闭设备电源。",
    confirmEyebrow: "确认电源操作",
    back: "返回",
    confirm: {
      reboot: {
        title: "重启此设备？",
        body: "CyberOS 将请求 systemd 正常停止服务并卸载文件系统，然后重启。",
        action: "立即重启"
      },
      shutdown: {
        title: "关闭此设备？",
        body: "CyberOS 将请求 systemd 正常停止服务并卸载文件系统，然后关闭电源。",
        action: "立即关机"
      },
      safetyNote: "正在进行的任务会被中断，请先等待重要传输和写入完成。"
    },
    requesting: {
      reboot: "正在请求重启",
      shutdown: "正在请求关机"
    },
    accepted: {
      reboot: "已请求重启，页面即将断开连接。",
      shutdown: "已请求关机，页面即将断开连接。"
    }
  },
  status: {
    starting: "启动中",
    offline: "离线",
    loading: "加载中",
    error: "错误",
    ready: "就绪",
    "agent-running": "Agent 运行中",
    reconnecting: "重连中",
    "creating-agent": "创建 agent",
    searching: "搜索中",
    queued: "已排队",
    cancelling: "取消中",
    cancelled: "已取消",
    applying: "应用中",
    rejecting: "拒绝中",
    restoring: "恢复中",
    "rolling-back": "回滚中"
  }
} as const;
