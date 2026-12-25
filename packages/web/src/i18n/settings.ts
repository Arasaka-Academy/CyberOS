export const settingsEn = {
  sectionsLabel: "Settings sections",
  searchPlaceholder: "Search settings",
  searchEmpty: "No settings match.",
  loading: {
    retry: "Retry",
    moduleFailed: "Settings details could not be loaded. You can still switch pages or close settings.",
    reloadPage: "Reload page",
    resources: {
      systemInfo: "System overview", buildInfo: "Version", providers: "Model provider", policy: "Pi Agent",
      docker: "Docker", vm: "Virtual machines", downloads: "Downloads", indexerSettings: "Indexer configuration",
      indexerStatus: "Indexer status", photoLibrary: "Photo library", photoProcessing: "Photo processing",
      photoStatus: "Photo status", network: "Wireless network", bluetooth: "Bluetooth",
      statusScreenSettings: "Status screen settings", statusScreenSnapshot: "Status screen preview"
    }
  },
  localProfile: "Local profile",
  secretInput: {
    clearOnSave: "Will be cleared on save",
    undoClear: "Undo clear"
  },
  groups: {
    general: "General",
    network: "Network & Connections",
    storage: "Files & Data",
    media: "Media & Downloads",
    ai: "AI & Voice",
    system: "System & Maintenance"
  },
  sections: {
    overview: {
      title: "Overview",
      description: "Service status and appliance identity."
    },
    systemProfile: {
      title: "System Profile",
      description: "Administrator identity shown across this appliance."
    },
    version: {
      title: "Version",
      description: "Release identity and source traceability."
    },
    modelProviders: {
      title: "Model Providers",
      description: "Third-party model provider credentials and endpoint routing."
    },
    audio: {
      title: "Audio",
      description: "Voice services, trusted input, host output and the system voice session."
    },
    piAgent: {
      title: "Pi Agent",
      description: "Pi execution policy, approvals, and project resource trust."
    },
    mcp: {
      title: "MCP",
      description: "Built-in capabilities and trusted Streamable HTTP servers."
    },
    skills: {
      title: "Skills",
      description: "Managed global Skills and read-only project Skills."
    },
    wireless: {
      title: "Wireless",
      description: "Wi-Fi adapters, radio, saved networks, and hotspot configuration."
    },
    proxy: { title: "Proxy", description: "Shared proxy configuration for supported services." },
    tailscale: { title: "Tailscale", description: "Private network, peers, exit nodes, and subnet routing." },
    bluetooth: {
      title: "Bluetooth",
      description: "Adapters, discovery, pairing, trust, and device connections."
    },
    docker: {
      title: "Docker",
      description: "Local Engine access, managed Compose Apps, and short-lived console sessions."
    },
    virtualMachines: {
      title: "Virtual Machines",
      description: "KVM/libvirt access, guest lifecycle, snapshots, and console sessions."
    },
    shares: {
      title: "Shares",
      description: "Global publishing state and credentials for authenticated file sharing."
    },
    files: {
      title: "Files & Preview",
      description: "File preview size limits."
    },
    indexer: {
      title: "Indexer",
      description: "Search indexing, document extraction, OCR, and rebuild state."
    },
    operations: {
      title: "Operations",
      description: "Health checks, maintenance status, and run history."
    },
    monitoring: {
      title: "Monitoring",
      description: "Collection state, retention windows, and metrics database limit."
    },
    backup: {
      title: "Backup",
      description: "Restic repository, credential, validation, and retention policy."
    },
    alerts: {
      title: "Alerts",
      description: "Email delivery, contacts, on-call rotation, and escalation policies."
    },
    photos: {
      title: "Photos",
      description: "Photo library location, indexing state, and processing limits."
    },
    media: {
      title: "Media",
      description: "Music, movie and series sources, scanning, matching, and TV settings."
    },
    nvr: {
      title: "NVR",
      description: "Recording storage location, retention, and quota."
    },
    appearance: {
      title: "Appearance",
      description: "Color scheme, display mode, and language for this browser."
    },
    downloads: {
      title: "Downloads",
      description: "HTTP and BitTorrent concurrency and the default download directory."
    }
  }
} as const;

export const settingsZh = {
  sectionsLabel: "设置分区",
  searchPlaceholder: "搜索设置",
  searchEmpty: "没有匹配的设置。",
  loading: {
    retry: "重试",
    moduleFailed: "设置详情加载失败，仍可切换页面或关闭设置。",
    reloadPage: "重新载入页面",
    resources: {
      systemInfo: "系统概览", buildInfo: "版本", providers: "模型 Provider", policy: "Pi Agent",
      docker: "Docker", vm: "虚拟机", downloads: "下载", indexerSettings: "索引器配置",
      indexerStatus: "索引器状态", photoLibrary: "照片库", photoProcessing: "照片处理",
      photoStatus: "照片状态", network: "无线网络", bluetooth: "蓝牙",
      statusScreenSettings: "状态屏设置", statusScreenSnapshot: "状态屏预览"
    }
  },
  localProfile: "本地配置",
  secretInput: {
    clearOnSave: "保存后清除",
    undoClear: "撤销清除"
  },
  groups: {
    general: "常规",
    network: "网络与连接",
    storage: "文件与数据",
    media: "媒体与下载",
    ai: "AI 与语音",
    system: "系统与维护"
  },
  sections: {
    overview: {
      title: "概览",
      description: "服务状态和设备身份。"
    },
    systemProfile: {
      title: "系统身份",
      description: "管理设备中展示的管理员身份。"
    },
    version: {
      title: "版本",
      description: "发布身份和源码追溯信息。"
    },
    modelProviders: {
      title: "模型 Provider",
      description: "第三方模型 provider 凭据和端点路由。"
    },
    audio: {
      title: "Audio",
      description: "配置语音服务、可信输入、主机输出和系统语音会话。"
    },
    piAgent: {
      title: "Pi Agent",
      description: "管理 Pi 执行策略、审批与项目资源信任。"
    },
    mcp: {
      title: "MCP",
      description: "管理内置能力与受信任的 Streamable HTTP Server。"
    },
    skills: {
      title: "Skills",
      description: "管理全局 Skills，并只读查看项目 Skills。"
    },
    wireless: {
      title: "无线网卡",
      description: "管理 Wi-Fi 网卡、射频、已保存网络和热点。"
    },
    proxy: { title: "代理", description: "配置供支持的服务使用的系统代理。" },
    tailscale: { title: "Tailscale", description: "私有网络、节点、出口节点与子网路由。" },
    bluetooth: {
      title: "蓝牙",
      description: "管理适配器、扫描、配对、信任和设备连接。"
    },
    docker: {
      title: "Docker",
      description: "本机 Engine 访问、托管 Compose App 和短时控制台会话。"
    },
    virtualMachines: {
      title: "虚拟机",
      description: "管理 KVM/libvirt 访问、客户机生命周期、快照和控制台会话。"
    },
    shares: {
      title: "共享",
      description: "管理文件共享的全局发布状态和认证凭据。"
    },
    files: {
      title: "文件与预览",
      description: "文件预览大小限制。"
    },
    indexer: {
      title: "索引服务",
      description: "搜索索引、文档提取、OCR 和重建状态。"
    },
    operations: {
      title: "运维",
      description: "健康检查、维护状态和运行历史。"
    },
    monitoring: {
      title: "监控",
      description: "管理采集状态、保留周期和指标数据库上限。"
    },
    backup: {
      title: "备份",
      description: "管理 Restic 仓库、凭据、验证和保留策略。"
    },
    alerts: {
      title: "告警",
      description: "管理邮件投递、联系人、值班轮换和升级策略。"
    },
    photos: {
      title: "相册",
      description: "照片库位置、索引状态和处理限制。"
    },
    media: {
      title: "媒体库",
      description: "管理音乐、电影与剧集目录、扫描、匹配和电视设置。"
    },
    nvr: {
      title: "监控（NVR）",
      description: "管理录像存储位置、保留天数和配额。"
    },
    appearance: {
      title: "外观",
      description: "当前浏览器的配色、明暗模式和语言偏好。"
    },
    downloads: {
      title: "下载",
      description: "设置 HTTP、BT 下载并发数及默认下载目录。"
    }
  }
} as const;
