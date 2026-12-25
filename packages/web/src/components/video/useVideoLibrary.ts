import type { MediaCollection, MediaSourceRecord, VideoHome, VideoPage, VideoQuery } from "@cyberos/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { toErrorMessage } from "../../lib/format.js";
import { getCollections, getVideoHome, getVideoPage, mediaRequest } from "../../lib/video-api.js";
import { useAppViewState } from "../../mobile/MobileNavigation.js";
import { appendNewItems } from "../media/media-pages.js";
import { videoListMode, videoPageQuery, type VideoView } from "./video-library.js";

export function useVideoLibrary() {
  const [view, setView] = useAppViewState<VideoView>("video.view", "home");
  const [home, setHome] = useState<VideoHome | null>(null);
  const [page, setPage] = useState<VideoPage>({ titles: [], nextCursor: null });
  const [query, setQuery] = useAppViewState<VideoQuery>("video.query", { sort: "title" });
  const [sources, setSources] = useState<MediaSourceRecord[]>([]);
  const [collections, setCollections] = useState<MediaCollection[]>([]);
  const [homeLoading, setHomeLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [homeVersion, setHomeVersion] = useState(0);
  const [version, setVersion] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const moreRequest = useRef<AbortController | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let live = true;
    void Promise.all([
      getVideoHome(),
      getCollections(),
      mediaRequest<{ sources: MediaSourceRecord[] }>("media/sources"),
    ])
      .then(([h, c, s]) => {
        if (live) {
          setHome(h);
          setCollections(c);
          setSources(s.sources);
          setHomeLoading(false);
        }
      })
      .catch((e) => {
        if (live) {
          setError(toErrorMessage(e));
          setHomeLoading(false);
        }
      });
    return () => {
      live = false;
    };
  }, [version, homeVersion]);
  useEffect(() => {
    const events = new EventSource("/api/media/events");
    let stamp = "";
    let progressStamp = "";
    events.addEventListener("snapshot", (e) => {
      try {
        const { progress, ...library } = JSON.parse(
          (e as MessageEvent<string>).data,
        ) as Record<string, unknown>;
        const next = JSON.stringify(library);
        if (next !== stamp) {
          stamp = next;
          reload();
        }
        const nextProgress = JSON.stringify(progress);
        if (nextProgress !== progressStamp) {
          progressStamp = nextProgress;
          setHomeVersion((v) => v + 1);
        }
      } catch {
        /* reconnect supplies another snapshot */
      }
    });
    return () => events.close();
  }, [reload]);
  const listMode = videoListMode(view, query);
  const loading = listMode ? listLoading : homeLoading;
  useEffect(() => {
    if (!listMode) return;
    const controller = new AbortController();
    setListLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      void getVideoPage(videoPageQuery(view, query), controller.signal)
        .then((next) => {
          if (controller.signal.aborted) return;
          setPage(next);
          setListLoading(false);
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setError(toErrorMessage(e));
            setListLoading(false);
          }
        });
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      moreRequest.current?.abort();
      moreRequest.current = null;
      setLoadingMore(false);
      setListLoading(false);
    };
  }, [view, query, version, listMode]);

  async function more() {
    if (!page.nextCursor || moreRequest.current) return;
    const controller = new AbortController();
    moreRequest.current = controller;
    setLoadingMore(true);
    try {
      const next = await getVideoPage(videoPageQuery(view, query, page.nextCursor), controller.signal);
      if (!controller.signal.aborted) {
        setPage((old) => ({ titles: appendNewItems(old.titles, next.titles), nextCursor: next.nextCursor }));
      }
    } catch (error) {
      if (!controller.signal.aborted) setError(toErrorMessage(error));
    } finally {
      if (moreRequest.current === controller) {
        moreRequest.current = null;
        setLoadingMore(false);
      }
    }
  }

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      reload();
    } catch (e) {
      setError(toErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return {
    panelRef, contentRef, view, setView, query, setQuery, version,
    home, collections, sources, page, listMode, loading, more, reload,
    act, busy: busy || loadingMore, setBusy, error, setError
  };
}

export type VideoLibrary = ReturnType<typeof useVideoLibrary>;
