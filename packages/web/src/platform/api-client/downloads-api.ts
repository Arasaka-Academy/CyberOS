/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 下载设置、任务和种子预览，保留 FormData 传输。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchEmpty, fetchField, fetchJson, jsonRequest } from "./http.js";

export type DownloadTask = Shared.DownloadTaskRecord;
export type DownloadSettings = Shared.PublicDownloadSettings;
export type DownloadWorkerHealth = Shared.DownloadWorkerHealth;
export type TorrentPreview = Shared.TorrentPreviewDetails;
export type TorrentTaskFile = Shared.TorrentTaskFileRecord;

export async function getDownloads(): Promise<{
  tasks: DownloadTask[];
  health: DownloadWorkerHealth;
}> {
  return fetchJson("/api/downloads");
}

export async function createDownload(input: {
  url: string;
  storagePoolId: string;
  targetDirectory: string;
  fileName: string;
  sha256?: string;
}): Promise<DownloadTask> {
  return fetchField("/api/downloads", "task", jsonRequest("POST", input));
}

export async function createMagnetPreview(magnet: string): Promise<TorrentPreview> {
  return fetchField("/api/downloads/torrent-previews", "preview", jsonRequest("POST", { magnet }));
}

export async function uploadTorrentPreview(file: File): Promise<TorrentPreview> {
  const body = new FormData();
  body.set("torrent", file);
  return fetchField("/api/downloads/torrent-previews", "preview", {
    method: "POST",
    body
  });
}

export async function getTorrentPreview(id: string): Promise<TorrentPreview> {
  return fetchField(`/api/downloads/torrent-previews/${encodeURIComponent(id)}`, "preview");
}

export async function deleteTorrentPreview(id: string): Promise<void> {
  await fetchEmpty(`/api/downloads/torrent-previews/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function createTorrentDownload(input: {
  torrentPreviewId: string;
  selectedFileIndices: number[];
  storagePoolId: string;
  targetDirectory: string;
  fileName: string;
  seedRatioLimit: number;
  seedTimeLimitSeconds: number;
}): Promise<DownloadTask> {
  return fetchField("/api/downloads", "task", jsonRequest("POST", input));
}

export async function getDownloadTaskFiles(id: string): Promise<TorrentTaskFile[]> {
  return fetchField(`/api/downloads/${encodeURIComponent(id)}/files`, "files");
}

export async function actOnDownload(
  id: string,
  action: "pause" | "resume" | "cancel" | "retry" | "stop-seeding"
): Promise<DownloadTask> {
  return fetchField(`/api/downloads/${encodeURIComponent(id)}/${action}`, "task", { method: "POST" });
}

export async function deleteDownload(id: string): Promise<void> {
  await fetchEmpty(`/api/downloads/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function getDownloadSettings(): Promise<DownloadSettings> {
  const body = await fetchJson<{ settings: DownloadSettings | null }>("/api/settings/downloads");
  return body.settings ?? {
    concurrency: 1,
    btConcurrency: 3,
    defaultStoragePoolId: null,
    defaultTargetDirectory: null,
    parallelRequestsPerTask: 4,
    segmentedDownloadMinBytes: 64 * 1024 * 1024,
    maxAutoRetries: 5,
    retryBaseDelayMs: 2_000,
    retryMaxDelayMs: 300_000,
    retryAfterMaxDelayMs: 900_000,
    connectTimeoutMs: 15_000,
    responseHeaderTimeoutMs: 30_000,
    readIdleTimeoutMs: 60_000,
    minFreeSpaceBytes: 0,
    maxFileSizeBytes: null,
    updatedAt: new Date(0).toISOString()
  };
}

export async function updateDownloadSettings(
  patch: Partial<Omit<DownloadSettings, "updatedAt">>
): Promise<DownloadSettings> {
  return fetchField("/api/settings/downloads", "settings", jsonRequest("PATCH", patch));
}
