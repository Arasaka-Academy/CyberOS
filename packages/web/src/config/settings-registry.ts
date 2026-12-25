/**
 * [INPUT]: 设置导航顺序、翻译路径、页面资源与保存前提。
 * [OUTPUT]: 由分类定义派生的页面 ID、分组、资源键与设置元数据。
 * [POS]: 设置外壳和运行时共享的纯配置，不加载页面实现。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export type SettingsGroupId = "general" | "network" | "storage" | "media" | "ai" | "system";

const definitions = {
  overview: { group: "general", label: "settings.sections.overview", required: ["systemInfo"] },
  appearance: { group: "general", label: "settings.sections.appearance" },
  notifications: { group: "general", label: { title: "browserNotifications.sectionTitle", description: "browserNotifications.sectionDescription" } },
  "system-profile": { group: "general", label: "settings.sections.systemProfile" },
  version: { group: "general", label: "settings.sections.version", required: ["buildInfo"] },

  wireless: { group: "network", label: "settings.sections.wireless", required: ["network"] },
  bluetooth: { group: "network", label: "settings.sections.bluetooth", required: ["bluetooth"] },
  proxy: { group: "network", label: "settings.sections.proxy" },
  tailscale: { group: "network", label: "settings.sections.tailscale" },

  files: { group: "storage", label: "settings.sections.files" },
  indexer: { group: "storage", label: "settings.sections.indexer", required: ["indexerSettings"], independent: ["indexerStatus"] },
  shares: { group: "storage", label: "settings.sections.shares" },
  backup: { group: "storage", label: "settings.sections.backup" },

  photos: { group: "media", label: "settings.sections.photos", independent: ["photoLibrary", "photoProcessing", "photoStatus"] },
  media: { group: "media", label: "settings.sections.media" },
  tv: { group: "media", label: "tvIdle" },
  nvr: { group: "media", label: "settings.sections.nvr" },
  downloads: { group: "media", label: "settings.sections.downloads", required: ["downloads"] },

  "model-providers": { group: "ai", label: "settings.sections.modelProviders", save: "providers" },
  "pi-agent": { group: "ai", label: "settings.sections.piAgent", save: "policy" },
  mcp: { group: "ai", label: "settings.sections.mcp" },
  skills: { group: "ai", label: "settings.sections.skills" },
  audio: { group: "ai", label: "settings.sections.audio" },

  docker: { group: "system", label: "settings.sections.docker", save: "docker" },
  "virtual-machines": { group: "system", label: "settings.sections.virtualMachines", save: "vm" },
  monitoring: { group: "system", label: "settings.sections.monitoring" },
  alerts: { group: "system", label: "settings.sections.alerts" },
  operations: { group: "system", label: "settings.sections.operations" },
  "status-screen": { group: "system", label: "settings.statusScreen", save: "statusScreenSettings", required: ["statusScreenSnapshot"] }
} as const satisfies Record<string, {
  group: SettingsGroupId;
  label: string | { title: string; description: string };
  save?: string;
  required?: readonly string[];
  independent?: readonly string[];
}>;

export type SettingsSectionId = keyof typeof definitions;
export interface SettingsSection {
  id: SettingsSectionId;
  group: SettingsGroupId;
}

function sectionDefinition(id: SettingsSectionId) {
  const entry = definitions[id];
  const save = "save" in entry ? entry.save : null;
  const required = [...(save ? [save] : []), ...("required" in entry ? entry.required : [])];
  const resources = [...required, ...("independent" in entry ? entry.independent : [])];
  const { label } = entry;
  return {
    id, group: entry.group, save, required, resources,
    titleKey: typeof label === "string" ? `${label}.title` as const : label.title,
    descriptionKey: typeof label === "string" ? `${label}.description` as const : label.description
  };
}

export const SETTINGS_SECTIONS = (Object.keys(definitions) as SettingsSectionId[]).map(sectionDefinition);
export type SettingsResourceKey = (typeof SETTINGS_SECTIONS)[number]["resources"][number];
const sectionsById = new Map(SETTINGS_SECTIONS.map(section => [section.id, section]));

export function settingsSection(id: SettingsSectionId) {
  return sectionsById.get(id)!;
}
