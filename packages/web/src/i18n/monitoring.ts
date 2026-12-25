export const monitoringEn = {
  title: "Monitoring",
  description: "Host resources, storage, service state, and CyberOS workload history.",
  actions: "Monitoring actions",
  noData: "No samples in this range",
  tabs: { label: "Monitoring views", overview: "Overview", rules: "Rules", incidents: "Incidents" },
  alerts: {
    unread: "{{count}} unread incidents",
    enabled: "Enabled",
    disabled: "Disabled",
    builtin: "Built in",
    noPolicy: "No email escalation",
    revisionConflict: "This rule changed elsewhere. Latest values were reloaded; review and try again.",
    severity: { warning: "Warning", critical: "Critical" },
    fields: {
      rule: "Rule", condition: "Condition", severity: "Severity", delivery: "State", actions: "Actions",
      name: "Name", metric: "Metric", selector: "Label selector (JSON)", transform: "Transform",
      aggregation: "Aggregation", window: "Window", comparator: "Comparator",
      triggerThreshold: "Trigger threshold", recoveryThreshold: "Recovery threshold",
      triggerDuration: "Trigger duration (seconds)", recoveryDuration: "Recovery duration (seconds)",
      noData: "No-data policy", policy: "Escalation policy"
    },
    rules: {
      title: "Alert rules", description: "Evaluate controlled metrics into independent series incidents.",
      add: "Add rule", empty: "No alert rules configured.", selectorError: "Selector must be a JSON object.",
      evaluationError: "Evaluation error",
      confirmDelete: "Delete this alert rule? Any firing incident will be closed as deleted."
    },
    editor: { title: "Rule editor", description: "Thresholds use hysteresis; counter metrics are evaluated as reset-aware rates." },
    incidents: {
      title: "Alert incidents", description: "{{firing}} firing · {{unread}} unread", filterLabel: "Incident status",
      empty: "No incidents match this filter.", markRead: "Mark as read", acknowledge: "Acknowledge",
      silence: "Silence", details: "View incident details", detailEyebrow: "Incident",
      overview: "Overview", status: "Status", series: "Series", firedAt: "Started", currentValue: "Current value",
      timeline: "Timeline", deliveries: "Email delivery", noDeliveries: "No email deliveries were created.",
      snapshots: "Evaluation snapshots", ruleSnapshot: "Rule snapshot", policySnapshot: "Escalation policy snapshot",
      noPolicySnapshot: "No escalation policy was attached when this incident fired.",
      attempts: "{{count}} attempts", createSilence: "Create silence", silenceScope: "Scope",
      scopeSeries: "This series", scopeRule: "Entire rule", silenceStarts: "Starts", silenceEnds: "Ends",
      silenceReason: "Reason",
      statuses: { firing: "Firing", resolved: "Resolved" },
      events: {
        fired: "Fired", acknowledged: "Acknowledged", read: "Marked as read", recovered: "Recovered",
        rule_changed: "Rule changed", disabled: "Rule disabled", deleted: "Rule deleted", silenced: "Silenced",
        unsilenced: "Silence ended", delivery_succeeded: "Email delivered", delivery_failed: "Email failed"
      },
      deliveryKinds: { firing: "Firing alert", reminder: "Reminder", resolved: "Resolution", test: "Test" },
      deliveryStatuses: { pending: "Pending", sending: "Sending", retrying: "Retrying", succeeded: "Succeeded", failed: "Failed", cancelled: "Cancelled" },
      filters: { all: "All", firing: "Firing", resolved: "Resolved" }
    }
  },
  range: { label: "Time range", "1h": "1h", "6h": "6h", "24h": "24h", "7d": "7d", "30d": "30d", "1y": "1y" },
  states: {
    disabled: "Disabled",
    disabledDetail: "Monitoring is disabled in CyberOS configuration. The service remains idle and no samples are written.",
    starting: "Starting",
    startingDetail: "Waiting for the first monitoring sample.",
    ready: "Ready",
    degraded: "Partial data",
    degradedDetail: "Some collectors are unavailable or metrics writes are paused. Available history remains queryable.",
    unavailable: "Offline",
    unavailableDetail: "Monitoring has not produced a sample in the last 30 seconds.",
    partialError: "The latest refresh failed. Previously loaded monitoring data remains visible."
  },
  overview: {
    title: "Appliance telemetry",
    detail: "Local samples are retained in the independent metrics database.",
    load: "Load 1 / 5 / 15",
    load1: "Load 1",
    queues: "Queued work",
    issues: "Health issues",
    database: "Metrics database"
  },
  metrics: {
    cpu: "CPU",
    memory: "Memory",
    network: "Network I/O",
    disk: "Disk I/O",
    current: "Current utilization",
    aggregate: "Aggregate throughput"
  },
  charts: {
    cpu: "CPU and load",
    cpuDescription: "CPU utilization and one-minute system load.",
    memory: "Memory",
    memoryDescription: "Used and total physical memory.",
    network: "Network traffic",
    networkDescription: "Receive and transmit rate by interface.",
    disk: "Disk throughput",
    diskDescription: "Read and write rate by block device.",
    temperature: "Temperature",
    temperatureDescription: "Available Linux thermal sensors."
  },
  capacity: {
    title: "Filesystem capacity",
    description: "State and configured NAS filesystem utilization.",
    state: "CyberOS state",
    nas: "NAS"
  },
  services: {
    title: "Services and collectors",
    description: "Fixed CyberOS units and the latest collector result.",
    active: "Active",
    inactive: "Inactive",
    collector: "{{name}} collector"
  },
  collectorStates: { ready: "Ready", error: "Failed", unsupported: "Not supported", disabled: "Disabled" },
  series: { read: "Receive / read", write: "Transmit / write", used: "Used", total: "Total", value: "Value" }
} as const;

export const monitoringZh = {
  title: "监控",
  description: "查看主机资源、存储、服务状态和 CyberOS 工作负载历史。",
  actions: "监控操作",
  noData: "此时间范围内没有样本",
  tabs: { label: "监控视图", overview: "概览", rules: "规则", incidents: "事件" },
  alerts: {
    unread: "{{count}} 个未读事件",
    enabled: "已启用",
    disabled: "已停用",
    builtin: "内建",
    noPolicy: "不发送升级邮件",
    revisionConflict: "该规则已被其他操作修改。已重新加载最新值，请确认后重试。",
    severity: { warning: "警告", critical: "严重" },
    fields: {
      rule: "规则", condition: "条件", severity: "级别", delivery: "状态", actions: "操作",
      name: "名称", metric: "指标", selector: "标签 selector（JSON）", transform: "转换",
      aggregation: "聚合", window: "窗口", comparator: "比较符",
      triggerThreshold: "触发阈值", recoveryThreshold: "恢复阈值",
      triggerDuration: "触发持续时间（秒）", recoveryDuration: "恢复持续时间（秒）",
      noData: "无数据策略", policy: "升级策略"
    },
    rules: {
      title: "告警规则", description: "对受控指标求值，并为每条完整序列生成独立事件。",
      add: "添加规则", empty: "尚未配置告警规则。", selectorError: "Selector 必须是 JSON 对象。",
      evaluationError: "评估错误",
      confirmDelete: "确认删除此告警规则？正在触发的事件会以 deleted 原因关闭。"
    },
    editor: { title: "规则编辑器", description: "阈值使用迟滞；counter 指标按可识别重置的速率求值。" },
    incidents: {
      title: "告警事件", description: "{{firing}} 个触发中 · {{unread}} 个未读", filterLabel: "事件状态",
      empty: "没有符合筛选条件的事件。", markRead: "标为已读", acknowledge: "确认",
      silence: "静默", details: "查看事件详情", detailEyebrow: "告警事件",
      overview: "概览", status: "状态", series: "序列", firedAt: "开始时间", currentValue: "当前值",
      timeline: "时间线", deliveries: "邮件投递", noDeliveries: "此事件没有生成邮件投递。",
      snapshots: "求值快照", ruleSnapshot: "规则快照", policySnapshot: "升级策略快照",
      noPolicySnapshot: "事件触发时未绑定升级策略。",
      attempts: "尝试 {{count}} 次", createSilence: "创建静默", silenceScope: "范围",
      scopeSeries: "当前序列", scopeRule: "整条规则", silenceStarts: "开始时间", silenceEnds: "结束时间",
      silenceReason: "原因",
      statuses: { firing: "触发中", resolved: "已恢复" },
      events: {
        fired: "已触发", acknowledged: "已确认", read: "已读", recovered: "已恢复",
        rule_changed: "规则已修改", disabled: "规则已停用", deleted: "规则已删除", silenced: "已静默",
        unsilenced: "静默已结束", delivery_succeeded: "邮件已送达", delivery_failed: "邮件失败"
      },
      deliveryKinds: { firing: "触发通知", reminder: "重复提醒", resolved: "恢复通知", test: "测试邮件" },
      deliveryStatuses: { pending: "等待中", sending: "发送中", retrying: "重试中", succeeded: "已送达", failed: "失败", cancelled: "已取消" },
      filters: { all: "全部", firing: "触发中", resolved: "已恢复" }
    }
  },
  range: { label: "时间范围", "1h": "1 小时", "6h": "6 小时", "24h": "24 小时", "7d": "7 天", "30d": "30 天", "1y": "1 年" },
  states: {
    disabled: "已停用",
    disabledDetail: "监控已在 CyberOS 配置中关闭。服务保持空闲，且不会写入样本。",
    starting: "正在启动",
    startingDetail: "正在等待第一批监控样本。",
    ready: "正常",
    degraded: "部分数据",
    degradedDetail: "部分采集器不可用或指标写入已暂停；已有历史数据仍可查询。",
    unavailable: "离线",
    unavailableDetail: "监控最近 30 秒内没有产生样本。",
    partialError: "最新刷新失败，仍显示此前加载的监控数据。"
  },
  overview: {
    title: "设备遥测",
    detail: "本机样本保存在独立的指标数据库中。",
    load: "负载 1 / 5 / 15",
    load1: "1 分钟负载",
    queues: "排队任务",
    issues: "健康问题",
    database: "指标数据库"
  },
  metrics: {
    cpu: "CPU",
    memory: "内存",
    network: "网络 I/O",
    disk: "磁盘 I/O",
    current: "当前使用率",
    aggregate: "汇总吞吐"
  },
  charts: {
    cpu: "CPU 与负载",
    cpuDescription: "CPU 使用率和 1 分钟系统负载。",
    memory: "内存",
    memoryDescription: "物理内存使用量与总量。",
    network: "网络流量",
    networkDescription: "各网卡的接收和发送速率。",
    disk: "磁盘吞吐",
    diskDescription: "各块设备的读写速率。",
    temperature: "温度",
    temperatureDescription: "Linux 可用的温度传感器。"
  },
  capacity: {
    title: "文件系统容量",
    description: "CyberOS 状态目录和已配置 NAS 文件系统的使用率。",
    state: "CyberOS 状态",
    nas: "NAS"
  },
  services: {
    title: "服务与采集器",
    description: "固定 CyberOS 服务和最近一次采集结果。",
    active: "运行中",
    inactive: "未运行",
    collector: "{{name}} 采集器"
  },
  collectorStates: { ready: "正常", error: "失败", unsupported: "不支持", disabled: "已停用" },
  series: { read: "接收 / 读取", write: "发送 / 写入", used: "已用", total: "总量", value: "数值" }
} as const;
