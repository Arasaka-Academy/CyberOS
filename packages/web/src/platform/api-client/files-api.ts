/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 目录、搜索、索引、预览、编辑、文件操作及批处理通知失效。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { type UploadProgress, uploadBinary } from "./upload.js";
import { fetchEmpty, fetchField, fetchJson, jsonRequest } from "./http.js";
import { notificationWrite } from "./notifications-api.js";

export interface FileEntry {
  name: string;
  path: string;
  kind: "directory" | "file" | "symlink" | "other";
  mimeType?: string;
  sizeBytes: number;
  modifiedAt: string;
  isSafe: boolean;
  gitStatus?: Shared.GitFileStatus;
}

export interface FileListing {
  entries: FileEntry[];
  git: Shared.GitDirectoryStatus | null;
}

export interface FileSearchResult {
  files: FileEntry[];
  git: Shared.GitDirectoryStatus | null;
}

export type IndexerStoragePoolStatus = Shared.IndexStoragePoolStatus;
export type IndexReindexRequest = Shared.IndexReindexRequest;
export type IndexSearchCategory = Shared.IndexSearchCategory;
export type IndexSearchPage = Shared.IndexSearchPage;
export type IndexSearchRequest = Shared.IndexSearchRequest;
export type IndexSearchResult = Shared.IndexSearchResult;
export type IndexSearchSortField = Shared.IndexSearchSortField;
export type IndexerServiceStatus = Shared.IndexerServiceStatus;
export type IndexerSettings = Shared.IndexerSettingsRecord;

export interface IndexerOverview extends IndexerServiceStatus {
  storagePools: IndexerStoragePoolStatus[];
}

export interface FileOperation {
  id: string;
  operation: string;
  sourcePath: string | null;
  targetPath: string | null;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type FileBatch = Shared.FileBatchRecord;
export type FilePreviewKind =
  | "directory"
  | "text"
  | "image"
  | "audio"
  | "video"
  | "pdf"
  | "document"
  | "spreadsheet"
  | "presentation"
  | "unsupported";

export interface FileMeta {
  path: string;
  name: string;
  kind: FileEntry["kind"];
  mimeType: string;
  previewKind: FilePreviewKind;
  sizeBytes: number;
  modifiedAt: string;
}

export interface TextPreview {
  path: string;
  content: string;
  truncated: boolean;
  maxBytes: number;
}

export interface EditableText extends TextPreview {
  modifiedAt: string;
  sizeBytes: number;
}

export interface SaveEditableTextResult {
  meta: FileMeta;
  textPreview: TextPreview;
  operation: FileOperation;
}

export interface FileMutationResult {
  operation: FileOperation;
  targetPath: string | null;
}

export interface FileExportResult {
  url: string;
  expiresAt: string;
  fileName: string;
}

export interface UploadFileResult {
  meta: FileMeta;
  operation: FileOperation;
}

export interface ExtractFileResult {
  operation: FileOperation;
  targetPath: string;
}

export const MAX_EDIT_TEXT_BYTES = 1024 * 1024;

function fileQuery(
  storagePoolId: string,
  path: string,
  options?: { q?: string; maxBytes?: string; download?: "1" }
): string {
  return new URLSearchParams({ storagePoolId, path, ...options }).toString();
}

export async function getFiles(storagePoolId: string, currentPath: string): Promise<FileListing> {
  return fetchJson(`/api/files?${fileQuery(storagePoolId, currentPath)}`);
}

export async function searchFiles(
  storagePoolId: string,
  currentPath: string,
  query: string
): Promise<FileSearchResult> {
  return fetchJson(`/api/search?${fileQuery(storagePoolId, currentPath, { q: query })}`);
}

export async function searchIndex(request: IndexSearchRequest): Promise<IndexSearchPage> {
  return fetchJson("/api/search", jsonRequest("POST", request));
}

export async function getIndexerStatus(storagePoolId?: string): Promise<IndexerStoragePoolStatus[]> {
  return (await getIndexerOverview(storagePoolId)).storagePools;
}

export async function getIndexerOverview(storagePoolId?: string): Promise<IndexerOverview> {
  const params = new URLSearchParams();
  if (storagePoolId) params.set("storagePoolId", storagePoolId);
  const query = params.size ? `?${params.toString()}` : "";
  return fetchJson(`/api/indexer/status${query}`);
}

export async function getIndexerSettings(): Promise<IndexerSettings> {
  return fetchField("/api/settings/indexer", "settings");
}

export async function updateIndexerSettings(
  patch: Partial<Omit<IndexerSettings, "updatedAt">>
): Promise<IndexerSettings> {
  return fetchField("/api/settings/indexer", "settings", jsonRequest("PATCH", patch));
}

export async function requestReindex(input: IndexReindexRequest): Promise<void> {
  await fetchEmpty("/api/indexer/reindex", jsonRequest("POST", input));
}

export async function getFileMeta(storagePoolId: string, currentPath: string): Promise<FileMeta> {
  return fetchField(`/api/files/meta?${fileQuery(storagePoolId, currentPath)}`, "meta");
}

export async function getTextPreview(
  storagePoolId: string,
  currentPath: string,
  maxBytes = 64 * 1024
): Promise<TextPreview> {
  const query = fileQuery(storagePoolId, currentPath, { maxBytes: String(maxBytes) });
  return fetchJson(`/api/files/text?${query}`);
}

export async function getEditableText(storagePoolId: string, currentPath: string): Promise<EditableText> {
  return fetchJson(`/api/files/edit-text?${fileQuery(storagePoolId, currentPath)}`);
}

export async function saveEditableText(input: {
  storagePoolId: string;
  currentPath: string;
  content: string;
  expectedModifiedAt: string | null;
}): Promise<SaveEditableTextResult> {
  return fetchJson("/api/files/edit-text", jsonRequest("PUT", {
    storagePoolId: input.storagePoolId,
    path: input.currentPath,
    content: input.content,
    expectedModifiedAt: input.expectedModifiedAt
  }));
}

export async function applyFileMutation(input: {
  storagePoolId: string;
  operation: "mkdir" | "rename" | "copy";
  sourcePath?: string;
  targetName?: string;
  targetPath?: string;
}): Promise<FileMutationResult> {
  return fetchJson("/api/files/mutations", jsonRequest("POST", input));
}

export async function createFileBatch(input: {
  storagePoolId: string;
  operation: "move" | "trash";
  sourcePaths: string[];
  targetDirectory?: string;
}): Promise<FileBatch> {
  return notificationWrite(fetchField("/api/files/batches", "batch", jsonRequest("POST", input)));
}

export async function getFileBatches(input: {
  storagePoolId?: string | null;
  limit?: number;
} = {}): Promise<FileBatch[]> {
  const params = new URLSearchParams();
  if (input.storagePoolId) params.set("storagePoolId", input.storagePoolId);
  params.set("limit", String(input.limit ?? 50));
  return fetchField(`/api/files/batches?${params.toString()}`, "batches");
}

export async function cancelFileBatch(batchId: string): Promise<FileBatch> {
  return notificationWrite(fetchField(`/api/files/batches/${encodeURIComponent(batchId)}/cancel`, "batch", { method: "POST" }));
}

export async function extractFile(input: { storagePoolId: string; path: string }): Promise<ExtractFileResult> {
  return fetchJson("/api/files/extract", jsonRequest("POST", input));
}

export async function uploadFile(input: {
  storagePoolId: string;
  path: string;
  file: File;
  signal?: AbortSignal;
  onProgress?: (progress: UploadProgress) => void;
}): Promise<UploadFileResult> {
  return uploadBinary({ ...input, url: `/api/files/upload?${fileQuery(input.storagePoolId, input.path)}` });
}

export function getFileBlobUrl(storagePoolId: string, currentPath: string): string {
  return `/api/files/blob?${fileQuery(storagePoolId, currentPath)}`;
}

export function getFileDownloadUrl(storagePoolId: string, currentPath: string): string {
  return `/api/files/blob?${fileQuery(storagePoolId, currentPath, { download: "1" })}`;
}

export async function createFileExport(input: {
  storagePoolId: string;
  sourcePaths: string[];
}): Promise<FileExportResult> {
  return fetchJson("/api/files/exports", jsonRequest("POST", input));
}

export function getFileVideoUrl(storagePoolId: string, currentPath: string): string {
  return `/api/files/video?${fileQuery(storagePoolId, currentPath)}`;
}

export async function getOperations(): Promise<FileOperation[]> {
  return fetchField("/api/operations", "operations");
}

export async function restoreTrashEntry(trashEntryId: string): Promise<void> {
  await fetchEmpty(`/api/trash/${trashEntryId}/restore`, { method: "POST" });
}

export async function rollbackOperation(operationId: string): Promise<void> {
  await fetchEmpty(`/api/operations/${operationId}/rollback`, { method: "POST" });
}
