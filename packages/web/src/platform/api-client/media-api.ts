/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 媒体库、来源匹配、TV 和点播控制。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchEmpty, fetchField, fetchJson, jsonRequest } from "./http.js";

export type MediaLibrarySettings = Shared.PublicMediaLibrarySettings;
export type MediaLibraryStatus = Shared.MediaLibraryStatus;
export type MediaMatchCandidate = Shared.MediaMatchCandidate;
export type MediaMatchStatus = Shared.MediaMatchStatus;
export type MediaScanRun = Shared.MediaScanRunRecord;
export type MediaSourceKind = Shared.MediaSourceKind;
export type MediaSource = Shared.MediaSourceRecord;
export type MediaTitleSummary = Shared.MediaTitleSummary;
export type TvModeStatus = Shared.TvModeStatus;
export type TvSettings = Shared.TvSettingsRecord;
export type VodPlayerStatus = Shared.VodPlayerStatus;
export type VodPlayerCommand =
  | { type: "play"; storagePoolId: string; path: string; startPositionSeconds?: number; audioDeviceId?: string; expectedSessionId?: string }
  | Exclude<Shared.VodPlayerCommand, { type: "play" }>;

export async function getTvSettings(): Promise<TvSettings> {
  return fetchField("/api/settings/tv", "settings");
}

export function getTvOutputOptions(): Promise<Shared.TvOutputOptions> {
  return fetchJson("/api/settings/tv/outputs");
}

export function applyTvOutput(): Promise<{ applied: true; drmConnector: string | null }> {
  return fetchJson("/api/settings/tv/apply-output", jsonRequest("POST", { confirmed: true }));
}

export async function updateTvSettings(
  input: Partial<Omit<TvSettings, "updatedAt">> & { confirmed?: boolean }
): Promise<TvSettings> {
  return fetchField("/api/settings/tv", "settings", jsonRequest("PATCH", input));
}

export async function getMediaLibrarySettings(): Promise<MediaLibrarySettings> {
  return fetchField("/api/media/settings", "settings");
}

export async function updateMediaLibrarySettings(input: {
  tmdbReadAccessToken?: string | null;
  tmdbUseProxy?: boolean;
  language?: string;
  region?: string | null;
}): Promise<MediaLibrarySettings> {
  return fetchField("/api/media/settings", "settings", jsonRequest("PATCH", input));
}

export async function getMediaSources(): Promise<MediaSource[]> {
  return fetchField("/api/media/sources", "sources");
}

export async function createMediaSource(input: {
  name: string;
  kind: MediaSourceKind;
  storagePoolId: string;
  path: string;
}): Promise<{ source: MediaSource; scan: MediaScanRun }> {
  return fetchJson(
    "/api/media/sources",
    jsonRequest("POST", input)
  );
}

export async function updateMediaSource(
  id: string,
  patch: { name?: string; enabled?: boolean }
): Promise<MediaSource> {
  return fetchField(`/api/media/sources/${encodeURIComponent(id)}`, "source", jsonRequest("PATCH", patch));
}

export async function deleteMediaSource(id: string): Promise<void> {
  await fetchEmpty(`/api/media/sources/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function requestMediaScan(sourceId: string): Promise<MediaScanRun> {
  return fetchField(`/api/media/sources/${encodeURIComponent(sourceId)}/scan`, "scan", { method: "POST" });
}

export async function getMediaLibraryStatus(): Promise<MediaLibraryStatus> {
  return fetchField("/api/media/status", "status");
}

export async function getTvStatus(): Promise<TvModeStatus> {
  return fetchField("/api/tv/status", "status");
}

export async function getMediaScans(sourceId?: string, limit = 20): Promise<MediaScanRun[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (sourceId) params.set("sourceId", sourceId);
  return fetchField(`/api/media/scans?${params.toString()}`, "scans");
}

export async function getMediaTitles(input: {
  kind?: MediaSourceKind;
  matchStatus?: MediaMatchStatus;
  query?: string;
  limit?: number;
} = {}): Promise<MediaTitleSummary[]> {
  const params = new URLSearchParams();
  if (input.kind) params.set("kind", input.kind);
  if (input.matchStatus) params.set("matchStatus", input.matchStatus);
  if (input.query) params.set("query", input.query);
  if (input.limit) params.set("limit", String(input.limit));
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  return fetchField(`/api/media/titles${suffix}`, "titles");
}

export async function getMediaMatchCandidates(id: string, query?: string): Promise<MediaMatchCandidate[]> {
  const params = new URLSearchParams();
  if (query?.trim()) params.set("query", query.trim());
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  return fetchField(`/api/media/titles/${encodeURIComponent(id)}/match-candidates${suffix}`, "candidates");
}

export async function updateMediaMatch(
  id: string,
  input: { tmdbId?: number | null; excluded?: boolean }
): Promise<MediaTitleSummary> {
  return fetchField(`/api/media/titles/${encodeURIComponent(id)}/match`, "title", jsonRequest("PUT", input));
}

export async function getVodPlayerStatus(): Promise<VodPlayerStatus> {
  return fetchField("/api/vod-player/status", "status");
}

export async function sendVodPlayerCommand(command: VodPlayerCommand): Promise<VodPlayerStatus> {
  return fetchField("/api/vod-player/command", "status", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(command)
  });
}
