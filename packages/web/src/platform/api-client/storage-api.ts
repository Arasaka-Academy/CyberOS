/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 存储池、iSCSI、协议共享和备份。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchField, fetchJson, jsonRequest } from "./http.js";

export interface StoragePool {
  id: string;
  name: string;
  mountpoint: string | null;
  path: string;
  filesystem: string | null;
  status: Shared.SystemStorageSummary["pools"][number]["status"];
}

export interface BackupStatus {
  enabled: boolean;
  repositoryConfigured: boolean;
  repositoryAvailable: boolean;
  passwordConfigured: boolean;
  repositoryPath: string | null;
  stagingPath: string | null;
  runs: Shared.BackupRunSummary[];
  alerts: Shared.IndexerAlert[];
}

export type StorageOperation = Shared.StorageOperationRecord;
export type StorageFilesystem = Shared.StorageFilesystem;
export type StorageRaidLevel = Shared.StorageRaidLevel;
export type BackupSettings = Shared.PublicBackupSettings;
export type StorageSummary = Shared.SystemStorageSummary;
export type ShareSettings = Shared.PublicShareSettings;
export type ShareSummary = Shared.ShareSummary;

export interface ShareAccountUpdateInput {
  username: string;
  password?: string;
  expectedUpdatedAt: string;
}

export type ShareSettingsInput = Partial<Omit<ShareSettings, "account" | "shares" | "updatedAt">> & {
  account?: {
    username: string;
    password?: string;
    clearPassword?: boolean;
  };
  shares?: ShareSettings["shares"];
};
export type ShareOperation = Shared.ShareOperationRecord;

export async function getSystemStorage(): Promise<StorageSummary> {
  return fetchField("/api/system/storage", "storage");
}

export async function getIscsiSummary(signal?: AbortSignal): Promise<Shared.IscsiSummary> {
  return fetchField("/api/storage/iscsi", "summary", signal ? { signal } : undefined);
}

export async function applyIscsiAction(input: Shared.IscsiAction): Promise<Shared.IscsiSummary> {
  return fetchField("/api/storage/iscsi/actions", "summary", jsonRequest("POST", input));
}

export async function getBackupSettings(): Promise<BackupSettings> {
  return fetchField("/api/settings/backup", "settings");
}

export async function getBackupDirectories(root?: string, directory?: string): Promise<Shared.BackupDirectoryListing> {
  const query = new URLSearchParams();
  if (root !== undefined) query.set("root", root);
  if (directory !== undefined) query.set("path", directory);
  return fetchJson(`/api/settings/backup/directories${query.size ? `?${query}` : ""}`);
}

export async function updateBackupSettings(
  input: Partial<Omit<BackupSettings, "updatedAt" | "passwordConfigured">>
): Promise<BackupSettings> {
  return fetchField("/api/settings/backup", "settings", jsonRequest("PATCH", input));
}

export async function setBackupCredential(password: string): Promise<BackupSettings> {
  return fetchField("/api/settings/backup/credential", "settings", jsonRequest("PUT", { password }));
}

export async function clearBackupCredential(): Promise<BackupSettings> {
  return fetchField("/api/settings/backup/credential", "settings", { method: "DELETE" });
}

export async function initializeBackupRepository(confirmed: boolean): Promise<BackupSettings> {
  return fetchField("/api/settings/backup/initialize", "settings", jsonRequest("POST", { confirmed }));
}

export async function validateBackupRepository(): Promise<BackupSettings> {
  return fetchField("/api/settings/backup/validate", "settings", { method: "POST" });
}

export async function getShareSettings(): Promise<ShareSettings> {
  return fetchField("/api/settings/shares", "settings");
}

export async function updateShareAccount(input: ShareAccountUpdateInput): Promise<ShareSettings> {
  return fetchField("/api/shares/account", "settings", jsonRequest("PUT", input));
}

export async function getShareSummary(): Promise<ShareSummary> {
  return fetchField("/api/shares/summary", "summary");
}

export async function mutateProtocolShare(input: {
  protocol: Shared.ShareProtocol;
  id?: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  expectedUpdatedAt: string;
  share?: ShareSettings["shares"][number];
  enabled?: boolean;
}): Promise<ShareSettings> {
  const { protocol, id, method, ...body } = input;
  return fetchField(
    `/api/shares/protocols/${protocol}${id ? `/${encodeURIComponent(id)}` : ""}`,
    "settings",
    jsonRequest(method, body)
  );
}

export async function applyShareSettings(input: {
  settings: ShareSettingsInput;
}): Promise<{
  settings: ShareSettings;
  operation: ShareOperation;
}> {
  return fetchJson("/api/shares/settings", jsonRequest("POST", input));
}

export async function createStoragePool(input: {
  name: string;
  raidLevel: StorageRaidLevel;
  devices: string[];
  filesystem: StorageFilesystem;
  confirm: boolean;
}): Promise<{
  operation: StorageOperation;
}> {
  return fetchJson("/api/storage/actions", jsonRequest("POST", { action: "create_pool", ...input }));
}

export async function deleteStoragePool(input: {
  poolId: string;
  confirmation: string;
}): Promise<{
  operation: StorageOperation;
}> {
  return fetchJson("/api/storage/actions", jsonRequest("POST", {
    action: "delete_pool",
    confirm: true,
    ...input
  }));
}

export async function getBackupStatus(): Promise<BackupStatus> {
  return fetchJson("/api/backup/status");
}
