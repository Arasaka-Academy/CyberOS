/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 终端标签页的初始化与生命周期。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchJson, jsonRequest } from "./http.js";

export type TerminalTab = Shared.TerminalTab;
export type TerminalTabState = Shared.TerminalTabState;

export async function getTerminalTabs(): Promise<TerminalTabState> {
  return fetchJson("/api/terminal/tabs");
}

export async function initializeTerminalTabs(): Promise<TerminalTabState> {
  return fetchJson("/api/terminal/tabs/initialize", { method: "POST" });
}

export async function createTerminalTab(): Promise<TerminalTabState> {
  return fetchJson("/api/terminal/tabs", { method: "POST" });
}

export async function renameTerminalTab(id: string, customTitle: string | null): Promise<TerminalTabState> {
  return fetchJson(`/api/terminal/tabs/${encodeURIComponent(id)}`, jsonRequest("PATCH", { customTitle }));
}

export async function activateTerminalTab(id: string): Promise<TerminalTabState> {
  return fetchJson(`/api/terminal/tabs/${encodeURIComponent(id)}/activate`, { method: "POST" });
}

export async function restartTerminalTab(id: string): Promise<TerminalTabState> {
  return fetchJson(`/api/terminal/tabs/${encodeURIComponent(id)}/restart`, { method: "POST" });
}

export async function deleteTerminalTab(id: string): Promise<TerminalTabState> {
  return fetchJson(`/api/terminal/tabs/${encodeURIComponent(id)}`, { method: "DELETE" });
}
