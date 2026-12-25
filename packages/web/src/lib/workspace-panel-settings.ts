/**
 * [INPUT]: 工作区面板 ID 和浏览器存储。
 * [OUTPUT]: 读取、校验和保存上次面板，存储不可用时回退到文件页。
 * [POS]: 面板偏好持久化，复用纯路由配置。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { isWorkspacePanelId, type WorkspacePanelId } from "../config/workspace-panels.js";
export { WORKSPACE_PANEL_IDS, type WorkspacePanelId } from "../config/workspace-panels.js";

export const WORKSPACE_PANEL_STORAGE_KEY = "cyberos:last-workspace-panel";
export const DEFAULT_WORKSPACE_PANEL: WorkspacePanelId = "files";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readStoredWorkspacePanel(storage: StorageLike | null = browserStorage()): WorkspacePanelId {
  try {
    const storedPanel = storage?.getItem(WORKSPACE_PANEL_STORAGE_KEY) ?? null;
    return isWorkspacePanelId(storedPanel) ? storedPanel : DEFAULT_WORKSPACE_PANEL;
  } catch {
    return DEFAULT_WORKSPACE_PANEL;
  }
}

export function writeStoredWorkspacePanel(
  panel: WorkspacePanelId,
  storage: StorageLike | null = browserStorage()
): void {
  try {
    storage?.setItem(WORKSPACE_PANEL_STORAGE_KEY, panel);
  } catch {
    // Panel switching still works for the current session when persistence is unavailable.
  }
}

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
