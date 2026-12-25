/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 照片库、时间线、地图、语义搜索与照片传输。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import type { FileOperation } from "./files-api.js";
import { type UploadProgress, uploadBinary } from "./upload.js";
import { fetchField, fetchJson, jsonRequest } from "./http.js";

export type PhotoAsset = Shared.PhotoAssetRecord;
export type PhotoJob = Shared.PhotoJobRecord;
export type PhotoLibrarySettings = Shared.PhotoLibrarySettingsRecord;
export type PhotoLibraryStatus = Shared.PhotoLibraryStatus;
export type PhotoProcessingSettings = Shared.PhotoProcessingSettingsRecord;
export type PhotoWorkerHealth = Shared.PhotoWorkerHealth;
export type PhotoMapQueryRequest = Shared.PhotoMapQueryRequest;
export type PhotoMapQueryResult = Shared.PhotoMapQueryResult;
export type PhotoMapSettings = Shared.PhotoManagedMapSettings;
export type PhotoMapSettingsResponse = Shared.PhotoMapSettingsResponse;
export type PhotoMetadataDetail = Shared.PhotoMetadataDetail;
export type PhotoMetadataField = Shared.PhotoMetadataField;
export type PhotoQueryAsset = Shared.PhotoQueryAsset;
export type PhotoQueryPage = Shared.PhotoQueryPage;
export type PhotoQueryRequest = Shared.PhotoQueryRequest;
export type PhotoTimelinePage = Shared.PhotoTimelinePage;

export interface PhotoExportResult {
  url: string;
  expiresAt: string | null;
}

export interface PhotosSemanticSettingsResponse {
  settings: Shared.PhotosSemanticSettings;
  status: Shared.PhotosSemanticIndexStatus;
}

export async function getPhotoLibrarySettings(): Promise<PhotoLibrarySettings | null> {
  return fetchField("/api/photos/settings", "settings");
}

export async function savePhotoLibrarySettings(input: {
  storagePoolId: string;
  path: string;
}): Promise<{ settings: PhotoLibrarySettings; job: PhotoJob }> {
  return fetchJson("/api/photos/settings", jsonRequest("PUT", input));
}

export async function getPhotoTimeline(cursor?: string | null, limit = 60): Promise<PhotoTimelinePage> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  return fetchJson(`/api/photos?${params.toString()}`);
}

export async function queryPhotos(input: PhotoQueryRequest, signal?: AbortSignal): Promise<PhotoQueryPage> {
  return fetchJson("/api/photos/query", { ...jsonRequest("POST", input), signal: signal ?? null });
}

export async function getPhotoMetadata(assetId: string, includeSensitive = false): Promise<PhotoMetadataDetail> {
  const params = includeSensitive ? "?includeSensitive=1" : "";
  return fetchField(`/api/photos/${encodeURIComponent(assetId)}/metadata${params}`, "metadata");
}

export async function getPhotoRecord(assetId: string): Promise<PhotoQueryAsset> {
  return fetchField(`/api/photos/${encodeURIComponent(assetId)}/record`, "photo");
}

export async function getPhotoMetadataFields(query = "", signal?: AbortSignal): Promise<PhotoMetadataField[]> {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  return fetchField(`/api/photos/metadata/fields?${params.toString()}`, "fields", { signal: signal ?? null });
}

export async function queryPhotoMap(input: PhotoMapQueryRequest, signal?: AbortSignal): Promise<PhotoMapQueryResult> {
  return fetchJson("/api/photos/map/query", { ...jsonRequest("POST", input), signal: signal ?? null });
}

export async function getPhotoMapSettings(): Promise<PhotoMapSettingsResponse> {
  return fetchJson("/api/photos/map/settings");
}

export async function downloadPhotoMap(): Promise<PhotoMapSettingsResponse> {
  return fetchJson("/api/photos/map/download", { method: "POST" });
}

export async function getPhotoLibraryStatus(): Promise<PhotoLibraryStatus> {
  return (await getPhotoStatus()).status;
}

export async function getPhotoStatus(): Promise<{
  status: PhotoLibraryStatus;
  workerHealth: PhotoWorkerHealth;
  semanticIndex?: Shared.PhotosSemanticIndexStatus;
}> {
  return fetchJson("/api/photos/status");
}

export function getPhotosSemanticSettings(): Promise<PhotosSemanticSettingsResponse> {
  return fetchJson("/api/settings/photos/semantic-search");
}

export function savePhotosSemanticSettings(patch: Shared.PhotosSemanticSettingsPatch): Promise<PhotosSemanticSettingsResponse> {
  return fetchJson("/api/settings/photos/semantic-search", jsonRequest("PATCH", patch));
}

export function testPhotosSemanticSettings(patch: Shared.PhotosSemanticSettingsPatch): Promise<{ model: Shared.PhotosEmbeddingModel }> {
  return fetchJson("/api/settings/photos/semantic-search/test", jsonRequest("POST", patch));
}

export function runPhotosSemanticIndex(action: "rebuild" | "retry"): Promise<{ status: Shared.PhotosSemanticIndexStatus }> {
  return fetchJson(`/api/photos/semantic-index/${action}`, { method: "POST" });
}

export async function getPhotoProcessingSettings(): Promise<PhotoProcessingSettings> {
  return fetchField("/api/settings/photos", "settings");
}

export async function updatePhotoProcessingSettings(
  patch: Partial<Omit<PhotoProcessingSettings, "updatedAt">>
): Promise<PhotoProcessingSettings> {
  return fetchField("/api/settings/photos", "settings", jsonRequest("PATCH", patch));
}

export async function requestPhotoScan(): Promise<PhotoJob> {
  return fetchField("/api/photos/scans", "job", { method: "POST" });
}

export async function uploadPhoto(
  file: File,
  directory?: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<{ path: string; operation: FileOperation }> {
  const params = new URLSearchParams({ name: file.name });
  if (directory) params.set("directory", directory);
  return uploadBinary({ url: `/api/photos/upload?${params.toString()}`, file, ...(onProgress ? { onProgress } : {}) });
}

export async function applyPhotoOperation(input: {
  assetIds: string[];
  operation: "move" | "trash";
  targetDirectory?: string;
}): Promise<{ operations: FileOperation[] }> {
  return fetchJson("/api/photos/actions", jsonRequest("POST", input));
}

export async function createPhotoExport(assetIds: string[]): Promise<PhotoExportResult> {
  return fetchJson("/api/photos/exports", jsonRequest("POST", { assetIds }));
}
