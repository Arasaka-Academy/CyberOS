/**
 * [INPUT]: 桌面面板顺序、管理面板集合和加载页标题。
 * [OUTPUT]: 工作区与管理面板 ID、路由校验、加载页翻译键。
 * [POS]: 供面板宿主、导航与上次面板偏好共用的纯配置。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
const MANAGEMENT_PANEL_IDS = ["docker", "virtualMachines", "network", "storage", "shares"] as const;
export type ManagementPanelId = typeof MANAGEMENT_PANEL_IDS[number];

export const WORKSPACE_PANEL_IDS = [
  "files", "photos", "music", "video", "terminal", "downloads", "monitoring", "nvr",
  ...MANAGEMENT_PANEL_IDS
] as const;
export type WorkspacePanelId = typeof WORKSPACE_PANEL_IDS[number];

export function isWorkspacePanelId(value: string | null): value is WorkspacePanelId {
  return WORKSPACE_PANEL_IDS.some(id => id === value);
}

export const WORKSPACE_PANEL_HEADERS = {
  files: ["workspace.files", "workspace.filesManagementDescription"],
  photos: ["workspace.photos.title", "workspace.photos.description"],
  music: ["workspace.panels.music", "music.subtitle"],
  video: ["video.title", "video.subtitle"],
  terminal: ["workspace.terminal.title", "workspace.terminal.description"],
  downloads: ["workspace.downloads.title", "workspace.downloads.description"],
  monitoring: ["workspace.monitoring.title", "workspace.monitoring.description"],
  nvr: ["nvr.title", "nvr.subtitle"],
  docker: ["workspace.management.docker.title", "workspace.management.docker.description"],
  virtualMachines: ["workspace.management.virtualMachines.title", "workspace.management.virtualMachines.description"],
  network: ["workspace.management.network.title", "workspace.management.network.description"],
  storage: ["workspace.management.storage.title", "workspace.management.storage.description"],
  shares: ["workspace.management.shares.title", "workspace.management.shares.description"]
} as const satisfies Record<WorkspacePanelId, readonly [string, string]>;
