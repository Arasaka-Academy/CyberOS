/**
 * [INPUT]: 依赖公共设置类型与界面翻译。
 * [OUTPUT]: 复用分类注册表，提供本地化标题、表单默认值和逐项策略选项。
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

import { settingsSection, type SettingsGroupId, type SettingsSection } from "./settings-registry.js";
export { SETTINGS_SECTIONS, type SettingsSectionId, type SettingsSection, type SettingsGroupId } from "./settings-registry.js";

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

export type ToolPolicyFormState = AgentCapabilityPolicySettings;

export const AGENT_CAPABILITY_POLICY_OPTIONS: AgentCapabilityPolicyMode[] = ["auto", "approve", "confirm", "disabled"];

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
  return t(settingsSection(section.id).titleKey);
}

export function settingsSectionDescription(section: SettingsSection, t: Translate): string {
  return t(settingsSection(section.id).descriptionKey);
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
