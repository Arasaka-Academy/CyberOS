import type { MusicLibraryStatus, MusicSource } from "@cyberos/shared";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toErrorMessage } from "../../lib/format.js";
import { musicRequest } from "../../lib/music-api.js";
import { useAppScroll, useAppViewState, useMobileBack } from "../../mobile/MobileNavigation.js";
import type { MusicLibraryView as View, MusicDetail as Detail } from "./MusicLibrarySkeleton.js";
import {
  DEFAULT_FILTERS, EMPTY, getMusicContent, isStaleMusicCursor, musicQueryParams, type Content, type MusicCollection
} from "./music-library.js";

export function useMusicLibrary(libraryVersion: number) {
  const [view, setView] = useAppViewState<View>("music.view", "home");
  const [detail, setDetail] = useAppViewState<Detail | null>("music.detail", null);
  const [query, setQuery] = useAppViewState("music.query", "");
  const [search, setSearch] = useAppViewState("music.search", "");
  const [filters, setFilters] = useAppViewState("music.filters", DEFAULT_FILTERS);
  const [sources, setSources] = useState<MusicSource[]>([]);
  const [library, setLibrary] = useState<MusicLibraryStatus | null>(null);
  const [content, setContent] = useState<Content>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [rowMenu, setRowMenu] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const backButton = useRef<HTMLButtonElement | null>(null);
  const detailOpener = useRef<{ kind: string; id: string } | null>(null);
  const focusRequest = useRef<"detail" | "back" | null>(null);
  useMobileBack(() => { if (detail) { closeDetail(); return true; } if (view !== "home") { showView("home"); return true; } return false; }, 10);
  const request = useRef<AbortController | null>(null);
  const reload = useCallback(() => setRefreshVersion((current) => current + 1), []);
  const resetContent = () => {
    setLoading(true);
    setContent(EMPTY);
  };

  const load = useCallback(async (continuation?: { previous: Content; cursor: string; section?: MusicCollection }) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError(null);
    if (!continuation) setContent(EMPTY);
    const params = continuation?.section && detail?.kind === "artist"
      ? new URLSearchParams({ artistId: detail.id, limit: "100", cursor: continuation.cursor }).toString()
      : musicQueryParams(search, filters, continuation?.cursor);
    try {
      const next = await getMusicContent(view, detail, params, signal, continuation?.previous, continuation?.section);
      if (!signal.aborted) setContent(next);
    } catch (failure) {
      if (signal.aborted) return;
      if (continuation && isStaleMusicCursor(failure)) reload();
      else setError(toErrorMessage(failure));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [detail, filters, reload, search, view]);

  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load, refreshVersion, libraryVersion]);

  const loadMore = () => content.nextCursor ? load({ previous: content, cursor: content.nextCursor }) : undefined;
  const loadCollectionMore = (section: MusicCollection) => {
    const cursor = content[`${section}NextCursor`];
    if (loading || !cursor || (view !== "search" && detail?.kind !== "artist")) return;
    return load({ previous: content, cursor, section });
  };
  useAppScroll(contentRef, `music.scroll:${view}:${detail?.id ?? ""}:${search}:${JSON.stringify(filters)}`, {
    ready: !loading, canLoadMore: Boolean(content.nextCursor) && !error, loadMore
  });

  useEffect(() => {
    if (loading || !focusRequest.current) return;
    if (focusRequest.current === "detail" && detail) backButton.current?.focus({ preventScroll: true });
    else if (focusRequest.current === "back" && !detail) {
      const opener = detailOpener.current;
      const target = Array.from(contentRef.current?.querySelectorAll<HTMLElement>("[data-music-entity], [data-music-item-id]") ?? []).find(element => opener?.kind === "track"
        ? element.dataset.musicItemId === opener.id
        : element.dataset.musicEntity === opener?.kind && element.dataset.musicId === opener?.id);
      const button = target?.querySelector<HTMLButtonElement>(opener?.kind === "track" ? ".music-row-menu > button" : ".music-media-open");
      (button ?? contentRef.current?.parentElement?.querySelector<HTMLButtonElement>('.music-tabs [aria-current="page"]'))?.focus({ preventScroll: true });
    }
    focusRequest.current = null;
  }, [loading, detail]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.all([
      musicRequest<{ sources: MusicSource[] }>("/sources", "GET", undefined, signal),
      musicRequest<{ status: MusicLibraryStatus }>("/status", "GET", undefined, signal)
    ]).then(([result, state]) => {
      if (signal.aborted) return;
      setSources(result.sources);
      setLibrary(state.status);
    }).catch((failure: unknown) => {
      if (!signal.aborted) setError(toErrorMessage(failure));
    });
    return () => controller.abort();
  }, [refreshVersion, libraryVersion]);

  const action = async (operation: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await operation();
      reload();
    } catch (failure) {
      setError(toErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  const favorite = (
    kind: "track" | "album" | "artist",
    item: { id: string; favorite: boolean },
  ) =>
    void action(() =>
      musicRequest("/favorites", "POST", {
        kind,
        id: item.id,
        favorite: !item.favorite,
      }),
    );
  const showView = (next: View, favorites = false) => {
    focusRequest.current = null;
    resetContent();
    setDetail(null);
    setView(next);
    setSearch("");
    setQuery("");
    setRowMenu(null);
    if (favorites) setFilters(current => ({ ...current, favorite: true }));
    reload();
  };
  const openDetail = (kind: Detail["kind"], id: string, title: string) => {
    const media = document.activeElement?.closest<HTMLElement>("[data-music-entity]");
    const track = document.activeElement?.closest<HTMLElement>("[data-music-item-id]");
    detailOpener.current = media?.dataset.musicId
      ? { kind: media.dataset.musicEntity ?? kind, id: media.dataset.musicId }
      : track?.dataset.musicItemId ? { kind: "track", id: track.dataset.musicItemId } : null;
    focusRequest.current = "detail";
    resetContent();
    setDetail({ kind, id, title });
    setRowMenu(null);
  };
  function closeDetail() {
    focusRequest.current = "back";
    resetContent();
    setDetail(null);
    setRowMenu(null);
  }
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    resetContent();
    setSearch(query);
    setDetail(null);
    setView(query.trim() ? "search" : "tracks");
    reload();
  };
  const applyFilters = (next: typeof filters) => {
    resetContent();
    setFilters(next);
    setDetail(null);
    if (view === "home") setView("tracks");
    reload();
  };
  const empty =
    !content.home &&
    !content.albums.length &&
    !content.artists.length &&
    !content.tracks.length &&
    !content.playlists.length;

  return {
    view, showView, detail, openDetail, closeDetail, setDetail, backButton, contentRef, rowMenu, setRowMenu,
    query, setQuery, filters, submitSearch, applyFilters, sources, library, content, empty, loading, busy, error, setError,
    reload, loadMore, loadCollectionMore, resetContent, action, favorite
  };
}

export type MusicLibrary = ReturnType<typeof useMusicLibrary>;
