import type { PhotoQueryFilters, PhotoQuerySortField, PhotosSearchInfo } from "@cyberos/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  getPhotoLibrarySettings, getPhotoMetadataFields, getPhotoRecord, getPhotoStatus, queryPhotos,
  type PhotoLibrarySettings, type PhotoMetadataField, type PhotoQueryAsset, type PhotoQueryPage
} from "../../api.js";
import { toErrorMessage } from "../../lib/format.js";
import { useAppScroll, useAppViewState } from "../../mobile/MobileNavigation.js";
import {
  isPhotoBusy, mergePhotos, photoLibraryLoadMode, readyPhotoQueryFilters,
  samePhotoMetadataFields, shouldRefreshPhotoSnapshot
} from "./photo-library.js";

export function usePhotoLibrary({
  configurationUpdatedAt, lightboxOpen, busy, selectedCount, clearSelection, onNotifyError
}: {
  configurationUpdatedAt: string | null;
  lightboxOpen: boolean;
  busy: boolean;
  selectedCount: number;
  clearSelection: () => void;
  onNotifyError: (message: string | null) => void;
}) {
  const [settings, setSettings] = useState<PhotoLibrarySettings | null>(null);
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof getPhotoStatus>> | null>(null);
  const status = snapshot?.status ?? null;
  const workerHealth = snapshot?.workerHealth ?? null;
  const semanticIndex = snapshot?.semanticIndex ?? null;
  const [searchInfo, setSearchInfo] = useState<PhotosSearchInfo | null>(null);
  const browseSortRef = useRef<PhotoQuerySortField>("captured_at");
  const [photos, setPhotos] = useState<PhotoQueryAsset[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [facets, setFacets] = useState<PhotoQueryPage["facets"] | null>(null);
  const [filters, setFilters] = useAppViewState<PhotoQueryFilters>("photos.filters", {});
  const [searchText, setSearchText] = useAppViewState("photos.search", "");
  const [sortField, setSortField] = useAppViewState<PhotoQuerySortField>("photos.sort", "captured_at");
  const [sortDirection, setSortDirection] = useAppViewState<"asc" | "desc">("photos.direction", "desc");
  const [view, setView] = useAppViewState<"timeline" | "map">("photos.view", "timeline");
  const [metadataFields, setMetadataFields] = useState<PhotoMetadataField[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [hasLoadedSnapshot, setHasLoadedSnapshot] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [paginationError, setPaginationError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const libraryRef = useRef<HTMLElement | null>(null);
  const libraryContentRef = useRef<HTMLDivElement | null>(null);
  const libraryRequestRef = useRef(0);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const configurationUpdatedAtRef = useRef(configurationUpdatedAt);
  const timelineRequestRef = useRef(0);
  const timelineAbortRef = useRef<AbortController | null>(null);
  const timelineLoadRef = useRef<((cursor?: string | null) => Promise<void>) | null>(null);
  const loadedQueryKeyRef = useRef<string | null>(null);
  const queryKeyRef = useRef("");
  const loadingMoreRef = useRef(false);
  const paginatedRef = useRef(false);
  const timelinePendingRef = useRef(false);
  const lastSnapshotRefreshRef = useRef(0);
  const lastSnapshotVersionRef = useRef<string | null>(null);
  const catalogDirtyRef = useRef(false);
  const canRefreshSnapshotRef = useRef<() => boolean>(() => false);
  // Recheck interaction state when a response arrives; the poll loop owns timing.
  canRefreshSnapshotRef.current = () => shouldRefreshPhotoSnapshot({
    view, selectedCount, lightboxOpen,
    paginated: paginatedRef.current, loading: loading || loadingMoreRef.current || busy,
    scrollTop: Math.max(libraryContentRef.current?.scrollTop ?? 0, libraryRef.current?.scrollTop ?? 0),
    now: 5_000, lastRefreshAt: 0
  });

  const statusBusy = isPhotoBusy(status?.state);
  const queryFilters = useMemo(() => readyPhotoQueryFilters(filters, metadataFields), [filters, metadataFields]);
  const effectiveSortField = sortField === "relevance" && !queryFilters.text?.trim() ? "captured_at" : sortField;
  const queryKey = useMemo(() => JSON.stringify({ filters: queryFilters, sortField: effectiveSortField, sortDirection }), [queryFilters, sortDirection, effectiveSortField]);

  async function refreshStatus() {
    const next = await getPhotoStatus();
    setSnapshot(next);
    return next.status;
  }

  const loadTimeline = useCallback(async (cursor: string | null = null, background = false) => {
    if (background && (timelinePendingRef.current || !canRefreshSnapshotRef.current())) return;
    if (cursor) paginatedRef.current = true;
    const requestId = cursor ? timelineRequestRef.current : ++timelineRequestRef.current;
    timelineAbortRef.current?.abort();
    const controller = new AbortController();
    timelineAbortRef.current = controller;
    timelinePendingRef.current = true;
    lastSnapshotRefreshRef.current = Date.now();
    try {
      const page = await queryPhotos({
        filters: queryFilters,
        sort: { field: effectiveSortField, direction: sortDirection },
        cursor,
        limit: 60,
        includeFacets: !cursor
      }, controller.signal);
      if (controller.signal.aborted || requestId !== timelineRequestRef.current) return;
      if (background && !canRefreshSnapshotRef.current()) return;
      setPhotos((current) => cursor ? mergePhotos(current, page.photos) : page.photos);
      setSearchInfo(page.search ?? null);
      setNextCursor(page.nextCursor);
      setTotal(page.total);
      if (!cursor) {
        paginatedRef.current = false;
        setFacets(page.facets);
      }
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    } finally {
      if (timelineAbortRef.current === controller) timelinePendingRef.current = false;
    }
  }, [queryFilters, sortDirection, effectiveSortField]);
  timelineLoadRef.current = loadTimeline;
  queryKeyRef.current = queryKey;

  const loadLibrary = useCallback(async () => {
    const requestId = ++libraryRequestRef.current;
    catalogAbortRef.current?.abort();
    catalogAbortRef.current = null;
    setLoading(true);
    setLoadError(null);
    try {
      const [nextSettings, snapshot] = await Promise.all([
        getPhotoLibrarySettings(),
        getPhotoStatus()
      ]);
      if (requestId !== libraryRequestRef.current) return;
      setSettings(nextSettings);
      setSnapshot(snapshot);
      if (nextSettings) {
        loadedQueryKeyRef.current = queryKeyRef.current;
        const catalogController = new AbortController();
        catalogAbortRef.current = catalogController;
        // Advanced filter fields can be expensive; they must not hold up the photos.
        void getPhotoMetadataFields("", catalogController.signal).then((fields) => {
          if (!catalogController.signal.aborted && requestId === libraryRequestRef.current) {
            setMetadataFields((current) => samePhotoMetadataFields(current, fields) ? current : fields);
          }
        }).catch((error: unknown) => {
          if (!catalogController.signal.aborted && requestId === libraryRequestRef.current) onNotifyError(toErrorMessage(error));
        }).finally(() => {
          if (catalogAbortRef.current === catalogController) catalogAbortRef.current = null;
        });
        await timelineLoadRef.current?.();
        if (requestId !== libraryRequestRef.current) return;
      }
      else {
        loadedQueryKeyRef.current = null;
        setPhotos([]);
        setNextCursor(null);
        setTotal(0);
        setFacets(null);
      }
      setHasLoadedSnapshot(true);
    } catch (error) {
      if (requestId !== libraryRequestRef.current) return;
      const message = toErrorMessage(error);
      setLoadError(message);
      onNotifyError(message);
    } finally {
      if (requestId === libraryRequestRef.current) {
        setLoading(false);
        setInitialLoadComplete(true);
      }
    }
  }, [onNotifyError]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    if (configurationUpdatedAtRef.current === configurationUpdatedAt) return;
    configurationUpdatedAtRef.current = configurationUpdatedAt;
    if (configurationUpdatedAt) void loadLibrary();
  }, [configurationUpdatedAt, loadLibrary]);

  useEffect(() => {
    if (!settings || loading || loadedQueryKeyRef.current === queryKey) return;
    loadedQueryKeyRef.current = queryKey;
    setPaginationError(null);
    void loadTimeline().catch((error) => {
      if (queryKeyRef.current !== queryKey) return;
      loadedQueryKeyRef.current = null;
      onNotifyError(toErrorMessage(error));
    });
  }, [loadTimeline, loading, onNotifyError, queryKey, settings]);

  useEffect(() => () => {
    libraryRequestRef.current += 1;
    catalogAbortRef.current?.abort();
    timelineRequestRef.current += 1;
    timelineAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!settings) return undefined;
    let active = true;
    const controller = new AbortController();
    let timer: number | null = null;
    const poll = async (): Promise<void> => {
      let nextBusy = statusBusy;
      try {
        const snapshot = await getPhotoStatus();
        if (!active) return;
        nextBusy = isPhotoBusy(snapshot.status.state);
        const version = JSON.stringify([snapshot.status.updatedAt, snapshot.status.total, snapshot.status.processed, snapshot.status.state,
          snapshot.semanticIndex?.indexed, snapshot.semanticIndex?.embeddingSpaceId, snapshot.semanticIndex?.state,
          snapshot.semanticIndex?.epoch, snapshot.semanticIndex?.minSimilarity]);
        const timelineChanged = version !== lastSnapshotVersionRef.current;
        if (nextBusy || statusBusy) catalogDirtyRef.current = true;
        setSnapshot(snapshot);
        if (timelineChanged && Date.now() - lastSnapshotRefreshRef.current >= 5_000
            && !timelinePendingRef.current && canRefreshSnapshotRef.current()) {
          await loadTimeline(null, true);
          if (active && canRefreshSnapshotRef.current()) lastSnapshotVersionRef.current = version;
        }
        if (!nextBusy && catalogDirtyRef.current && !catalogAbortRef.current && canRefreshSnapshotRef.current()) {
          const requestKey = queryKeyRef.current;
          const [page, fields] = await Promise.all([
            queryPhotos({ filters: queryFilters, sort: { field: effectiveSortField, direction: sortDirection }, limit: 1, includeFacets: true }, controller.signal),
            getPhotoMetadataFields("", controller.signal)
          ]);
          if (active && queryKeyRef.current === requestKey) {
            setFacets(page.facets);
            setMetadataFields((current) => samePhotoMetadataFields(current, fields) ? current : fields);
            catalogDirtyRef.current = false;
          }
        }
      } catch (error) {
        if (active) onNotifyError(toErrorMessage(error));
      } finally {
        if (active) timer = window.setTimeout(() => void poll(), nextBusy ? 2_000 : 5_000);
      }
    };
    timer = window.setTimeout(() => void poll(), statusBusy ? 2_000 : 5_000);
    return () => {
      active = false;
      controller.abort();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [loadTimeline, onNotifyError, queryFilters, settings, sortDirection, effectiveSortField, statusBusy]);
  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMoreRef.current) return;
    const loadQueryKey = queryKeyRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setPaginationError(null);
    try {
      await loadTimeline(nextCursor);
    } catch (error) {
      if (queryKeyRef.current !== loadQueryKey) return;
      if (error && typeof error === "object" && "statusCode" in error && error.statusCode === 409) {
        try { await loadTimeline(null); }
        catch (refreshError) {
          if (queryKeyRef.current !== loadQueryKey) return;
          const message = toErrorMessage(refreshError);
          setPaginationError(message); onNotifyError(message);
        }
        return;
      }
      const message = toErrorMessage(error);
      setPaginationError(message);
      onNotifyError(message);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [loadTimeline, nextCursor, onNotifyError]);

  useAppScroll(libraryContentRef, `photos.scroll:${queryKey}:${view}`, { ready: initialLoadComplete && !loading, canLoadMore: Boolean(nextCursor) && !paginationError, loadMore });

  async function resolveMapAsset(assetId: string) {
    const existing = photos.find((photo) => photo.id === assetId);
    if (existing) return existing;
    const asset = await getPhotoRecord(assetId);
    setPhotos((current) => mergePhotos(current, [asset]));
    return asset;
  }

  function updateFilter<K extends keyof PhotoQueryFilters>(key: K, value: PhotoQueryFilters[K]) {
    setFilters((current) => {
      const next = { ...current, [key]: value };
      if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) delete next[key];
      return next;
    });
    resetQueryUi();
  }

  function applyFilters(nextFilters: PhotoQueryFilters) {
    setFilters(nextFilters);
    resetQueryUi();
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = searchText.trim();
    if ((filters.text ?? "") === text) return;
    if (text && semanticIndex && semanticIndex.state !== "disabled") {
      if (sortField !== "relevance") browseSortRef.current = sortField;
      setSortField("relevance"); setSortDirection("desc");
    } else if (!text && sortField === "relevance") setSortField(browseSortRef.current);
    setFilters((current) => {
      if (text) return { ...current, text };
      const { text: _text, ...rest } = current;
      return rest;
    });
    resetQueryUi();
  }

  function updateSortField(field: PhotoQuerySortField) {
    if (field === sortField) return;
    setSortField(field);
    resetQueryUi();
  }

  function reverseSortDirection() {
    setSortDirection((current) => current === "asc" ? "desc" : "asc");
    resetQueryUi();
  }

  function resetQueryUi() {
    clearSelection();
    setNextCursor(null);
    setPaginationError(null);
    libraryContentRef.current?.scrollTo({ top: 0 });
    libraryRef.current?.scrollTo({ top: 0 });
  }

  const loadMode = photoLibraryLoadMode(initialLoadComplete, hasLoadedSnapshot, loadError);
  return {
    libraryRef, libraryContentRef, settings, status, workerHealth, statusBusy,
    initialLoadComplete, loading, loadError, loadMode, loadLibrary, refreshStatus,
    refreshTimeline: () => timelineLoadRef.current?.(),
    photos, resolveMapAsset, queryFilters, view,
    pagination: { nextCursor, loadingMore, paginationError, loadMore },
    toolbar: {
      filters, searchText, setSearchText, submitSearch, semanticIndex, searchInfo, setView,
      effectiveSortField, sortDirection, updateSortField, reverseSortDirection,
      facets, metadataFields, applyFilters, total
    },
    updateFilter
  };
}
