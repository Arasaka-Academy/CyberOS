import type { MediaTitleSummary, VideoTitleDetail } from "@cyberos/shared";
import { useCallback, useRef, useState, useEffect } from "react";
import { toErrorMessage } from "../../lib/format.js";
import { getVideoDetail } from "../../lib/video-api.js";
import { useAppScroll, useAppViewState, useMobileBack } from "../../mobile/MobileNavigation.js";
import type { VideoLibrary } from "./useVideoLibrary.js";
import { videoSelection } from "./video-library.js";

export function useVideoDetail(
  {
    version, tv, setError, setBusy, view, setView, query, setQuery, page, home, collections,
    panelRef, contentRef, loading, busy, error, more, act
  }: VideoLibrary & { tv: boolean },
  requestedTitleId?: string | null,
  onCloseRequestedTitle?: (restoreSearch: boolean) => void
) {
  const [detail, setDetail] = useState<VideoTitleDetail | null>(null);
  const [detailId, setDetailId] = useAppViewState<string | null>("video.detail", null);
  const [selected, setSelected] = useAppViewState("video.selected", "");
  const [season, setSeason] = useAppViewState<number | null>("video.season", null);
  const detailSequence = useRef(0);
  const returnFocus = useRef<{ element: HTMLElement; scroll: number; poster: number; titleId: string; regionIndex: number } | null>(null);
  const collectionFocus = useRef<string | null>(null);
  const restoreCollectionFocus = useRef(false);
  const restorePosterFocus = useRef(false);
  const activeDetailId = detailId ?? detail?.id;
  useEffect(() => {
    const id = activeDetailId;
    if (!id) return;
    const controller = new AbortController();
    const sequence = detailSequence.current;
    setError(null);
    void getVideoDetail(id, controller.signal)
      .then((next) => {
        if (controller.signal.aborted || sequence !== detailSequence.current)
          return;
        setDetail(next);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || sequence !== detailSequence.current)
          return;
        // Retain the requested detail so a temporary failure can be retried.
        setError(toErrorMessage(error));
      });
    return () => controller.abort();
  }, [version, activeDetailId]);
  useEffect(() => {
    if (!tv || !restoreCollectionFocus.current || view !== "collections" || query.collectionId || loading || activeDetailId) return;
    const frame = window.requestAnimationFrame(() => {
      const buttons = [...(panelRef.current?.querySelectorAll<HTMLElement>("[data-tv-collection]") ?? [])];
      const target = buttons.find(button => button.dataset.tvCollection === collectionFocus.current) ?? buttons[0];
      if (target) {
        target.focus();
        restoreCollectionFocus.current = false;
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [tv, view, query.collectionId, loading, activeDetailId, collections]);
  useEffect(() => {
    if (!tv || !restorePosterFocus.current || loading || activeDetailId) return;
    const frame = window.requestAnimationFrame(() => {
      const target = returnFocus.current;
      const region = target ? panelRef.current?.querySelectorAll<HTMLElement>('[data-tv-region="grid"]')[target.regionIndex] : null;
      const byTitle = [...(region?.querySelectorAll<HTMLElement>("[data-tv-title]") ?? [])].find(element => element.dataset.tvTitle === target?.titleId);
      const element = target?.element.isConnected ? target.element : byTitle ?? (target ? panelRef.current?.querySelectorAll<HTMLElement>(".video-poster")[target.poster] : null);
      if (element) {
        if (contentRef.current) contentRef.current.scrollTop = target?.scroll ?? 0;
        element.focus({ preventScroll: true });
      } else panelRef.current?.querySelector<HTMLElement>('.video-navigation button[aria-pressed="true"]')?.focus();
      restorePosterFocus.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [tv, loading, activeDetailId, page, home]);
  const open = async (title: MediaTitleSummary, preferred?: string) => {
    if (tv && document.activeElement instanceof HTMLElement) {
      const region = document.activeElement.closest<HTMLElement>('[data-tv-region="grid"]');
      returnFocus.current = {
        element: document.activeElement,
        scroll: contentRef.current?.scrollTop ?? 0,
        poster: [...(panelRef.current?.querySelectorAll(".video-poster") ?? [])].indexOf(document.activeElement),
        titleId: title.id,
        regionIndex: [...(panelRef.current?.querySelectorAll('[data-tv-region="grid"]') ?? [])].indexOf(region as HTMLElement),
      };
    }
    const sequence = ++detailSequence.current;
    setError(null);
    setBusy(true);
    try {
      const next = await getVideoDetail(title.id);
      if (sequence !== detailSequence.current) return;
      setDetail(next);
      setDetailId(next.id);
      const selection = videoSelection(next, preferred);
      setSeason(selection.season);
      setSelected(selection.selected);
    } catch (error) {
      if (sequence === detailSequence.current) setError(toErrorMessage(error));
    } finally {
      if (sequence === detailSequence.current) setBusy(false);
    }
  };
  const closeDetail = useCallback((restoreSearch = true) => {
    detailSequence.current++;
    restorePosterFocus.current = tv && restoreSearch && !requestedTitleId;
    setDetail(null);
    setDetailId(null);
    setBusy(false);
    if (requestedTitleId) onCloseRequestedTitle?.(restoreSearch);
  }, [tv, requestedTitleId, onCloseRequestedTitle, setDetailId]);
  useEffect(() => {
    if (!tv || !detail) return;
    const frame = window.requestAnimationFrame(() => (panelRef.current?.querySelector<HTMLElement>("[data-tv-detail-primary]") ?? panelRef.current?.querySelector<HTMLElement>(".video-back"))?.focus({ preventScroll: true }));
    return () => window.cancelAnimationFrame(frame);
  }, [tv, detail?.id]);
  useMobileBack(() => { if (detailId || detail) { closeDetail(); return true; } if (view !== "home") { setView("home"); return true; } return false; }, 10);
  useEffect(() => {
    if (!requestedTitleId) return;
    let live = true;
    void getVideoDetail(requestedTitleId)
      .then((next) => {
        if (live) {
          setDetail(next);
          setDetailId(next.id);
          setSeason(next.seasons[0]?.seasonNumber ?? null);
          setSelected(
            next.progress?.fileId ??
              next.files[0]?.id ??
              next.seasons[0]?.episodes[0]?.files[0]?.id ??
              "",
          );
        }
      })
      .catch((e) => {
        if (live) setError(toErrorMessage(e));
      });
    return () => {
      live = false;
    };
  }, [requestedTitleId, setDetailId]);
  useEffect(() => {
    if (!tv) return;
    const back = () => {
      if (detail || detailId || busy) { closeDetail(); return; }
      if (query.collectionId) {
        restoreCollectionFocus.current = true;
        setQuery(({ collectionId: _collection, ...rest }) => rest);
      } else {
        setView("home");
        setQuery({ sort: "title" });
        window.requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>(".video-navigation button")?.focus());
      }
    };
    const home = () => {
      restoreCollectionFocus.current = false;
      closeDetail(false);
      setView("home");
      setQuery({ sort: "title" });
      if (contentRef.current) contentRef.current.scrollTop = 0;
      window.requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>(".video-navigation button")?.focus());
    };
    window.addEventListener("cyberos:video-back", back);
    window.addEventListener("cyberos:video-home", home);
    return () => {
      window.removeEventListener("cyberos:video-back", back);
      window.removeEventListener("cyberos:video-home", home);
    };
  }, [tv, detail, detailId, busy, query.collectionId, closeDetail, setView, setQuery]);

  useAppScroll(contentRef, `video.scroll:${view}:${detailId ?? ""}:${JSON.stringify(query)}`, { ready: !loading && !busy && (!detailId || Boolean(detail)), canLoadMore: Boolean(page.nextCursor) && !error && !detailId, loadMore: more });

  function updateDetail(work: () => Promise<unknown>) {
    if (!detail) return;
    const sequence = detailSequence.current;
    void act(async () => {
      await work();
      if (sequence !== detailSequence.current) return;
      const next = await getVideoDetail(detail.id);
      if (sequence === detailSequence.current) setDetail(next);
    });
  }

  function openCollection(id: string) {
    collectionFocus.current = id;
    setQuery((current) => ({ ...current, collectionId: id }));
  }

  return { detail, selected, setSelected, season, setSeason, open, closeDetail, updateDetail, openCollection };
}

export type VideoDetail = ReturnType<typeof useVideoDetail>;
