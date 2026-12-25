/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 系统信息、状态屏、电源和运维任务。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchField, fetchJson, jsonRequest } from "./http.js";

export type SystemHealth = Shared.SystemHealthSummary;
export type OpsRun = Shared.OpsRunRecord;
export type OpsTask = Shared.OpsTask;
export type OpsTaskOverview = Shared.OpsTaskOverview;
export type SystemOperations = Shared.SystemOperationsResponse;
export type SystemInfo = Shared.PublicSystemInfo;
export type SystemProfileSettings = Shared.SystemProfileSettingsRecord;
export type BuildInfo = Shared.PublicBuildInfo;
export type SystemPowerAction = Shared.SystemPowerAction;
export type SystemPowerResult = Shared.SystemPowerResult;
export type SystemInfoStorageVolume = Shared.PublicSystemInfo["storage"]["volumes"][number];
export type StatusScreenSettings = Shared.StatusScreenSettingsRecord;
export type StatusScreenPage = Shared.StatusScreenPage;
export type StatusScreenWidget = Shared.StatusScreenWidget;
export type StatusScreenWidgetType = Shared.StatusScreenWidgetType;
export type StatusScreenSnapshot = Shared.StatusScreenSnapshot;

export async function getSystemInfo(): Promise<SystemInfo> {
  return fetchField("/api/settings/system-info", "info");
}

export async function getBuildInfo(): Promise<BuildInfo> {
  return fetchField("/api/system/build-info", "build");
}

export async function requestSystemPower(action: SystemPowerAction): Promise<SystemPowerResult> {
  return fetchField("/api/system/power", "result", jsonRequest("POST", { action, confirmed: true }));
}

export async function getStatusScreenSettings(): Promise<StatusScreenSettings> {
  return fetchField("/api/settings/status-screen", "settings");
}

export async function saveStatusScreenSettings(
  input: Partial<Omit<StatusScreenSettings, "updatedAt">>
): Promise<StatusScreenSettings> {
  return fetchField("/api/settings/status-screen", "settings", jsonRequest("PATCH", input));
}

export async function getStatusScreenSnapshot(): Promise<StatusScreenSnapshot> {
  return fetchField("/api/system/status-screen/snapshot", "snapshot");
}

export async function getSystemProfileSettings(): Promise<SystemProfileSettings> {
  return fetchField("/api/settings/system-profile", "settings");
}

export async function updateSystemProfileSettings(
  input: Partial<Omit<SystemProfileSettings, "updatedAt">>
): Promise<SystemProfileSettings> {
  return fetchField("/api/settings/system-profile", "settings", jsonRequest("PATCH", input));
}

export async function getSystemHealth(): Promise<SystemHealth> {
  return fetchJson("/api/system/health");
}

export async function getSystemOperations(
  task?: OpsTask,
  limit = 60
): Promise<SystemOperations> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (task) params.set("task", task);
  return fetchJson(`/api/system/operations?${params.toString()}`);
}

export async function runSystemOperation(
  task: OpsTask,
  confirmed = false
): Promise<{ task: OpsTask; accepted: true }> {
  return fetchField(
    `/api/system/operations/${task}/run`,
    "result",
    jsonRequest("POST", task === "maintenance" ? { confirmed } : {})
  );
}
