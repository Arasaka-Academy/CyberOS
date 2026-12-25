/**
 * [INPUT]: 面板配置、Lucide 图标与独立的 Agent 和设置入口。
 * [OUTPUT]: 应用定义、桌面面板列表、移动端主屏和 Dock。
 * [POS]: 共用面板图标与导航文案，按各入口原有顺序排列。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Activity, Bot, Container, Download, Files, HardDrive, Images, MonitorCog, MonitorPlay, Music2, Network, Settings, Share2, TerminalSquare, Video, type LucideIcon } from "lucide-react";
import { WORKSPACE_PANEL_IDS, type WorkspacePanelId } from "../config/workspace-panels.js";
export { isWorkspacePanelId } from "../config/workspace-panels.js";

export type MobileAppId = WorkspacePanelId | "agent" | "settings";
export interface AppDefinition {
  id: MobileAppId;
  labelKey: `workspace.panels.${WorkspacePanelId}` | "mobile.agent" | "common.actions.systemSettings";
  shortLabelKey: `workspace.panels.${WorkspacePanelId}Short` | "mobile.agent" | "mobile.settings";
  Icon: LucideIcon;
}

const panelIcons = {
  files: Files, photos: Images, video: MonitorPlay, music: Music2,
  terminal: TerminalSquare, downloads: Download, monitoring: Activity, nvr: Video,
  docker: Container, virtualMachines: MonitorCog, network: Network, storage: HardDrive, shares: Share2
} satisfies Record<WorkspacePanelId, LucideIcon>;

const panels = (Object.keys(panelIcons) as WorkspacePanelId[]).map(id => ({
  id,
  Icon: panelIcons[id],
  labelKey: `workspace.panels.${id}` as const,
  shortLabelKey: `workspace.panels.${id}Short` as const
}));

export function workspaceApp(id: WorkspacePanelId) {
  return panels.find(panel => panel.id === id)!;
}

export const APP_REGISTRY: readonly AppDefinition[] = [
  ...panels,
  { id: "agent", Icon: Bot, labelKey: "mobile.agent", shortLabelKey: "mobile.agent" },
  { id: "settings", Icon: Settings, labelKey: "common.actions.systemSettings", shortLabelKey: "mobile.settings" }
];

export function isMobileAppId(value: string): value is MobileAppId {
  return APP_REGISTRY.some((app) => app.id === value);
}

function apps(ids: readonly MobileAppId[]): readonly AppDefinition[] {
  return ids.map((id) => APP_REGISTRY.find((app) => app.id === id)!);
}

export const WORKSPACE_APPS: readonly (typeof panels)[number][] = WORKSPACE_PANEL_IDS.map(workspaceApp);
export const MOBILE_GRID_APPS = apps(["video", "downloads", "monitoring", "nvr", "docker", "virtualMachines", "network", "storage", "shares", "terminal", "settings"]);
export const MOBILE_DOCK_APPS = apps(["files", "photos", "music", "agent"]);
