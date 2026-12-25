import { appendNewItems } from "../media/media-pages.js";
import type { PhotoMetadataCondition, PhotoQueryFilters } from "@cyberos/shared";
import { photoMediaKind, type PhotoMediaKind } from "@cyberos/shared/photos-config";
import type {
  PhotoAsset, PhotoLibraryStatus, PhotoMetadataField, PhotoQueryAsset, PhotoWorkerHealth
} from "../../api.js";
import type { SupportedLocale } from "../../i18n/locale.js";

export function shouldRefreshPhotoSnapshot(input: {
  view: string; selectedCount: number; lightboxOpen: boolean; paginated: boolean;
  loading: boolean; scrollTop: number; now: number; lastRefreshAt: number;
}): boolean {
  return input.view === "timeline" && input.selectedCount === 0 && !input.lightboxOpen
    && !input.paginated && !input.loading && input.scrollTop <= 1
    && input.now - input.lastRefreshAt >= 5_000;
}

export function photoLibraryLoadMode(
  initialLoadComplete: boolean,
  hasLoadedSnapshot: boolean,
  loadError: string | null
): "loading" | "error" | "content" {
  if (!initialLoadComplete) return "loading";
  if (loadError && !hasLoadedSnapshot) return "error";
  return "content";
}

export function groupPhotosByDate<T extends PhotoAsset & {
  metadata?: { capturedAtLocal?: string | null } | null;
}>(assets: T[], locale: SupportedLocale) {
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const groups: Array<{ key: string; dateKey: string; label: string; photos: T[] }> = [];
  for (const asset of assets) {
    const localCaptureDate = localCalendarDate(asset.metadata?.capturedAtLocal);
    const takenAt = new Date(asset.takenAt);
    const validDate = localCaptureDate ?? (Number.isFinite(takenAt.getTime()) ? takenAt : new Date(asset.mtimeMs));
    const dateKey = localCaptureDate
      ? asset.metadata!.capturedAtLocal!.slice(0, 10)
      : [validDate.getFullYear(), String(validDate.getMonth() + 1).padStart(2, "0"), String(validDate.getDate()).padStart(2, "0")].join("-");
    const previous = groups.at(-1);
    if (previous?.dateKey === dateKey) previous.photos.push(asset);
    // Relevance order can revisit a date; the first photo keeps each group unique
    // and its identity stable when another page extends the group.
    else groups.push({ key: `${dateKey}-${asset.id}`, dateKey, label: formatter.format(validDate), photos: [asset] });
  }
  return groups;
}

export function isPhotoBusy(state: PhotoLibraryStatus["state"] | undefined): boolean {
  return state === "queued" || state === "discovering" || state === "processing" || state === "retrying";
}

export function photoRuntimeAlert(
  status: PhotoLibraryStatus | null,
  workerHealth: PhotoWorkerHealth | null
): {
  tone: "warning" | "danger";
  state: PhotoLibraryStatus["state"];
  workerStatus: PhotoWorkerHealth["status"];
  error: string | null;
  errorCode: PhotoLibraryStatus["errorCode"];
  nextRetryAt: string | null;
} | null {
  const hasRuntimeProblem = status?.state === "degraded" || status?.state === "offline" ||
    Boolean(status?.errorCode) || (workerHealth !== null && workerHealth.status !== "ready");
  if (!hasRuntimeProblem) return null;
  const state = status?.state ?? "offline";
  const workerStatus = workerHealth?.status ?? "unavailable";
  return {
    tone: state === "offline" || workerStatus === "unavailable" ? "danger" : "warning",
    state,
    workerStatus,
    error: status?.error ?? null,
    errorCode: status?.errorCode ?? null,
    nextRetryAt: status?.nextRetryAt ?? null
  };
}

export function photoAspectRatio(width: number | null, height: number | null): number {
  return width !== null && height !== null && Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
    ? width / height
    : 1;
}

export function shouldAutoLoadPhotos({
  view,
  nextCursor,
  loadingMore,
  paginationError
}: {
  view: "timeline" | "map";
  nextCursor: string | null;
  loadingMore: boolean;
  paginationError: string | null;
}): boolean {
  return view === "timeline" && Boolean(nextCursor) && !loadingMore && !paginationError;
}

export function retryCountdown(nextRetryAt: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.ceil((Date.parse(nextRetryAt) - now) / 1_000));
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

function localCalendarDate(value: string | null | undefined): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})T/u);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function photoMediaKindForAsset(photo: Pick<PhotoAsset, "name" | "mimeType">): PhotoMediaKind {
  return photoMediaKind(photo.name) ?? (photo.mimeType.startsWith("video/") ? "video" : "image");
}

export function samePhotoMetadataFields(left: PhotoMetadataField[], right: PhotoMetadataField[]): boolean {
  return left.length === right.length && left.every((field, index) => {
    const other = right[index];
    return other !== undefined && field.key === other.key && field.valueType === other.valueType &&
      field.count === other.count && field.sensitive === other.sensitive;
  });
}

export function readyPhotoQueryFilters(
  filters: PhotoQueryFilters,
  metadataFields: PhotoMetadataField[] = []
): PhotoQueryFilters {
  const advanced = filters.advanced;
  if (!advanced) return filters;
  const conditions: PhotoMetadataCondition[] = [];
  for (const condition of advanced.conditions) {
    if (condition.operator === "exists" || condition.operator === "not_exists") {
      conditions.push(condition);
      continue;
    }
    const values = Array.isArray(condition.value) ? condition.value : [condition.value];
    if (!values.length || values.some((value) => value === undefined || String(value).trim() === "")) continue;
    if (condition.operator === "between" && (condition.valueTo === undefined || String(condition.valueTo).trim() === "")) continue;
    const valueType = metadataFields.find((field) => field.key === condition.key)?.valueType;
    const coercedValues = values.map((value) => value === undefined ? undefined : coerceMetadataScalar(value, valueType));
    if (coercedValues.some((value) => value === undefined)) continue;
    const valueTo = condition.valueTo === undefined ? undefined : coerceMetadataScalar(condition.valueTo, valueType);
    if (condition.valueTo !== undefined && valueTo === undefined) continue;
    const nextCondition: PhotoMetadataCondition = {
      ...condition,
      value: Array.isArray(condition.value)
        ? coercedValues as Array<string | number | boolean>
        : coercedValues[0] as string | number | boolean
    };
    if (valueTo !== undefined && typeof valueTo !== "boolean") nextCondition.valueTo = valueTo;
    conditions.push(nextCondition);
  }
  if (!conditions.length) {
    const { advanced: _advanced, ...rest } = filters;
    return rest;
  }
  return { ...filters, advanced: { ...advanced, conditions } };
}

function coerceMetadataScalar(
  value: string | number | boolean,
  valueType: PhotoMetadataField["valueType"] | undefined
): string | number | boolean | undefined {
  if (valueType === "number") {
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if (valueType === "boolean") {
    if (typeof value === "boolean") return value;
    const normalized = String(value).trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
    return undefined;
  }
  return value;
}

export function mergePhotos(current: PhotoQueryAsset[], incoming: PhotoQueryAsset[]): PhotoQueryAsset[] {
  return appendNewItems(current, incoming);
}

/** Selection follows the visible timeline, including after a snapshot refresh. */
export function retainVisibleSelection(current: Set<string>, photos: readonly Pick<PhotoQueryAsset, "id">[]) {
  if (!current.size) return current;
  const visible = new Set(photos.map((photo) => photo.id));
  const retained = [...current].filter((id) => visible.has(id));
  return retained.length === current.size ? current : new Set(retained);
}
