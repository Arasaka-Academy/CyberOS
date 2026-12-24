/**
 * [INPUT]: 依赖公共设置类型与界面翻译。
 * [OUTPUT]: 提供设置分类、表单默认值和逐项策略选项。
 * [POS]: 设置界面的配置边界；完全权限默认关闭。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { TFunction } from "i18next";
import type {
  BuildInfo,
  DockerSettings,
  DownloadSettings,
  IndexerSettings,
  ModelProviderSettings,
  ModelProviderName,
  VmSettings,
  PhotoLibraryStatus,
  AgentCapabilityPolicyMode,
  AgentCapabilityPolicySettings
} from "../api.js";

export type SettingsSectionId =
  | "overview"
  | "status-screen"
  | "notifications"
  | "system-profile"
  | "version"
  | "model-providers"
  | "audio"
  | "pi-agent"
  | "mcp"
  | "skills"
  | "wireless"
  | "proxy"
  | "tailscale"
  | "bluetooth"
  | "docker"
  | "virtual-machines"
  | "shares"
  | "files"
  | "indexer"
  | "operations"
  | "monitoring"
  | "backup"
  | "alerts"
  | "photos"
  | "media"
  | "tv"
  | "nvr"
  | "downloads"
  | "appearance";

export type SettingsGroupId = "general" | "network" | "storage" | "media" | "ai" | "system";
export type SettingsState = "ready" | "missing" | "loading";

type Translate = TFunction<"translation">;

export interface ModelProviderFormState {
  providerName: ModelProviderName;
  baseUrl: string;
  model: string;
  apiKey: string;
  clearApiKey: boolean;
}

export interface DockerSettingsFormState {
  enabled: boolean;
  updatedAt: string;
}

export interface VmSettingsFormState {
  enabled: boolean;
  updatedAt: string;
}

export interface SettingsSection {
  id: SettingsSectionId;
  group: SettingsGroupId;
}

export type ToolPolicyFormState = AgentCapabilityPolicySettings;

export const AGENT_CAPABILITY_POLICY_OPTIONS: AgentCapabilityPolicyMode[] = ["auto", "approve", "confirm", "disabled"];

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: "overview",
    group: "general"
  },
  {
    id: "appearance",
    group: "general"
  },
  {
    id: "notifications",
    group: "general"
  },
  {
    id: "system-profile",
    group: "general"
  },
  {
    id: "version",
    group: "general"
  },
  {
    id: "wireless",
    group: "network"
  },
  {
    id: "bluetooth",
    group: "network"
  },
  {
    id: "proxy",
    group: "network"
  },
  {
    id: "tailscale",
    group: "network"
  },
  {
    id: "files",
    group: "storage"
  },
  {
    id: "indexer",
    group: "storage"
  },
  {
    id: "shares",
    group: "storage"
  },
  {
    id: "backup",
    group: "storage"
  },
  {
    id: "photos",
    group: "media"
  },
  {
    id: "media",
    group: "media"
  },
  {
    id: "tv",
    group: "media"
  },
  {
    id: "nvr",
    group: "media"
  },
  {
    id: "downloads",
    group: "media"
  },
  {
    id: "model-providers",
    group: "ai"
  },
  {
    id: "pi-agent",
    group: "ai"
  },
  {
    id: "mcp",
    group: "ai"
  },
  {
    id: "skills",
    group: "ai"
  },
  {
    id: "audio",
    group: "ai"
  },
  {
    id: "docker",
    group: "system"
  },
  {
    id: "virtual-machines",
    group: "system"
  },
  {
    id: "monitoring",
    group: "system"
  },
  {
    id: "alerts",
    group: "system"
  },
  {
    id: "operations",
    group: "system"
  },
  {
    id: "status-screen",
    group: "system"
  }
];

const SECTION_TITLE_KEYS = {
  notifications: "browserNotifications.sectionTitle",
  overview: "settings.sections.overview.title",
  "status-screen": "settings.statusScreen.title",
  "system-profile": "settings.sections.systemProfile.title",
  version: "settings.sections.version.title",
  "model-providers": "settings.sections.modelProviders.title",
  audio: "settings.sections.audio.title",
  "pi-agent": "settings.sections.piAgent.title",
  mcp: "settings.sections.mcp.title",
  skills: "settings.sections.skills.title",
  wireless: "settings.sections.wireless.title",
  proxy: "settings.sections.proxy.title",
  tailscale: "settings.sections.tailscale.title",
  bluetooth: "settings.sections.bluetooth.title",
  docker: "settings.sections.docker.title",
  "virtual-machines": "settings.sections.virtualMachines.title",
  shares: "settings.sections.shares.title",
  files: "settings.sections.files.title",
  indexer: "settings.sections.indexer.title",
  operations: "settings.sections.operations.title",
  monitoring: "settings.sections.monitoring.title",
  backup: "settings.sections.backup.title",
  alerts: "settings.sections.alerts.title",
  photos: "settings.sections.photos.title",
  media: "settings.sections.media.title",
  tv: "tvIdle.title",
  nvr: "settings.sections.nvr.title",
  downloads: "settings.sections.downloads.title",
  appearance: "settings.sections.appearance.title"
} as const satisfies Record<SettingsSectionId, string>;

const SECTION_DESCRIPTION_KEYS = {
  notifications: "browserNotifications.sectionDescription",
  overview: "settings.sections.overview.description",
  "status-screen": "settings.statusScreen.description",
  "system-profile": "settings.sections.systemProfile.description",
  version: "settings.sections.version.description",
  "model-providers": "settings.sections.modelProviders.description",
  audio: "settings.sections.audio.description",
  "pi-agent": "settings.sections.piAgent.description",
  mcp: "settings.sections.mcp.description",
  skills: "settings.sections.skills.description",
  wireless: "settings.sections.wireless.description",
  proxy: "settings.sections.proxy.description",
  tailscale: "settings.sections.tailscale.description",
  bluetooth: "settings.sections.bluetooth.description",
  docker: "settings.sections.docker.description",
  "virtual-machines": "settings.sections.virtualMachines.description",
  shares: "settings.sections.shares.description",
  files: "settings.sections.files.description",
  indexer: "settings.sections.indexer.description",
  operations: "settings.sections.operations.description",
  monitoring: "settings.sections.monitoring.description",
  backup: "settings.sections.backup.description",
  alerts: "settings.sections.alerts.description",
  photos: "settings.sections.photos.description",
  media: "settings.sections.media.description",
  tv: "tvIdle.description",
  nvr: "settings.sections.nvr.description",
  downloads: "settings.sections.downloads.description",
  appearance: "settings.sections.appearance.description"
} as const satisfies Record<SettingsSectionId, string>;

const GROUP_LABEL_KEYS = {
  general: "settings.groups.general",
  network: "settings.groups.network",
  storage: "settings.groups.storage",
  media: "settings.groups.media",
  ai: "settings.groups.ai",
  system: "settings.groups.system"
} as const satisfies Record<SettingsGroupId, string>;

export function modelSettingsToForm(settings: ModelProviderSettings | null): ModelProviderFormState {
  return {
    providerName: settings?.providerName ?? "openai",
    baseUrl: settings?.baseUrl ?? "",
    model: settings?.model ?? "",
    apiKey: "",
    clearApiKey: false
  };
}

export function dockerSettingsToForm(settings: DockerSettings | null): DockerSettingsFormState {
  return {
    enabled: settings?.enabled ?? false,
    updatedAt: settings?.updatedAt ?? new Date(0).toISOString()
  };
}

export function vmSettingsToForm(settings: VmSettings | null): VmSettingsFormState {
  return {
    enabled: settings?.enabled ?? false,
    updatedAt: settings?.updatedAt ?? new Date(0).toISOString()
  };
}

export function settingsGroupLabel(group: SettingsGroupId, t: Translate): string {
  return t(GROUP_LABEL_KEYS[group]);
}

export function settingsSectionTitle(section: SettingsSection, t: Translate): string {
  return t(SECTION_TITLE_KEYS[section.id]);
}

export function settingsSectionDescription(section: SettingsSection, t: Translate): string {
  return t(SECTION_DESCRIPTION_KEYS[section.id]);
}

export function settingsSectionState(
  section: SettingsSection,
  settings: ModelProviderSettings | null,
  dockerSettings: DockerSettings | null,
  buildInfo: BuildInfo | null = null,
  downloadSettings: DownloadSettings | null = null,
  photoStatus: PhotoLibraryStatus | null = null,
  indexerSettings: IndexerSettings | null = null,
  vmSettings: VmSettings | null = null
): SettingsState {
  if (section.id === "model-providers") {
    return settings?.apiKeyConfigured ? "ready" : "missing";
  }
  if (section.id === "docker") {
    return dockerSettings ? "ready" : "missing";
  }
  if (section.id === "virtual-machines") {
    return vmSettings ? "ready" : "missing";
  }
  if (section.id === "version") {
    return buildInfo && buildInfo.version !== "unknown" ? "ready" : "missing";
  }
  if (section.id === "downloads") {
    return downloadSettings ? "ready" : "missing";
  }
  if (section.id === "indexer") {
    return indexerSettings ? "ready" : "missing";
  }
  if (section.id === "photos") {
    if (
      photoStatus?.state === "queued" ||
      photoStatus?.state === "discovering" ||
      photoStatus?.state === "processing" ||
      photoStatus?.state === "retrying"
    ) {
      return "loading";
    }
    if (photoStatus?.state === "degraded" || photoStatus?.state === "offline" || photoStatus?.state === "unconfigured") {
      return "missing";
    }
    return photoStatus?.state === "ready" ? "ready" : "missing";
  }
  return "ready";
}

export function providerLabel(providerName: ModelProviderName, t: Translate): string {
  switch (providerName) {
    case "openai":
      return t("settings.modelProvider.providers.openai");
    case "anthropic":
      return t("settings.modelProvider.providers.anthropic");
    default:
      return providerName;
  }
}

export function defaultToolPolicyForm(): ToolPolicyFormState {
  return {
    fullAccess: false,
    policies: {
      "cyberos.files.list": "auto",
      "cyberos.files.read": "auto",
      "cyberos.files.search": "auto",
      "cyberos.files.grep": "auto",
      "cyberos.files.find": "auto",
      "cyberos.files.mutate": "approve",
      "cyberos.files.edit": "approve",
      "cyberos.files.write": "approve",
      "cyberos.shell.run": "confirm"
    },
    updatedAt: new Date(0).toISOString()
  };
}
