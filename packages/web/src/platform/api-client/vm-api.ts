/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 虚拟机配置、操作和控制台会话。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import type { AgentMessage, Job } from "./agent-api.js";
import { fetchField, fetchJson, jsonRequest } from "./http.js";

export type VmSummary = Shared.VmSummary;
export type VmOperation = Shared.VmOperationRecord;
export type VmAction = Shared.VmOperationAction;

export interface VmActionResult {
  message: AgentMessage;
  job: Job;
  approval: null;
  operation: VmOperation;
  consoleSession?: VmConsoleSession;
}

export interface VmConsoleSession {
  id: string;
  operationId: string;
  domainName: string;
  status: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  websocketUrl: string;
}

export type VmSettings = Shared.VmSettingsRecord;

export async function getVmSummary(): Promise<VmSummary> {
  return fetchField("/api/vms/summary", "summary");
}

export async function getVmOperations(): Promise<VmOperation[]> {
  return fetchField("/api/vms/operations", "operations");
}

export async function executeVmOperation(input: {
  action: VmAction;
  domainName?: string;
  snapshotName?: string;
  vcpu?: number;
  vcpuTopology?: { sockets: number; cores: number; threads: number };
  memoryBytes?: number;
  memoryBacking?: Shared.VmMemoryBacking;
  osVariant?: string;
  firmware?: Shared.VmFirmware;
  machineType?: string;
  cpuMode?: Shared.VmCpuMode;
  cpuModel?: string;
  diskSizeBytes?: number;
  diskBus?: Shared.VmDiskBus;
  diskCache?: Shared.VmDiskCache;
  diskDiscard?: Shared.VmDiskDiscard;
  isoPath?: string;
  isoStoragePoolId?: string;
  diskPath?: string;
  networkName?: string;
  networkModel?: Shared.VmNetworkModel;
  macAddress?: string;
  graphics?: Shared.VmGraphics;
  videoModel?: Shared.VmVideoModel;
  bootMenu?: boolean;
  autostart?: boolean;
}): Promise<VmActionResult> {
  return fetchJson("/api/vms/actions", jsonRequest("POST", input));
}

export async function createVmConsoleSession(operationId: string): Promise<VmConsoleSession> {
  return fetchField("/api/vms/console-sessions", "consoleSession", jsonRequest("POST", { operationId }));
}

export async function getVmSettings(): Promise<VmSettings> {
  return fetchField("/api/settings/vm", "settings");
}

export async function saveVmSettings(input: Omit<VmSettings, "updatedAt">): Promise<VmSettings> {
  return fetchField("/api/settings/vm", "settings", jsonRequest("PATCH", input));
}
