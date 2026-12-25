import type { MusicTrack } from "@cyberos/shared";
import { useRef, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toErrorMessage } from "../../lib/format.js";
import { musicRequest } from "../../lib/music-api.js";
import { playableTrackIds } from "./music-library.js";
import type { MusicLibrary } from "./useMusicLibrary.js";
import type { useMusicRemote } from "./MusicProvider.js";

export function useMusicPlayback({ loading, view, detail, setError }: MusicLibrary, remote: ReturnType<typeof useMusicRemote>) {
  const { t } = useTranslation();
  const [collectionBusy, setCollectionBusy] = useState<string | null>(null);
  const collectionRequest = useRef<AbortController | null>(null);
  const play = (
    tracks: MusicTrack[],
    type: "replace" | "append" | "insert-next" = "replace",
  ) => {
    if (loading) return;
    const ids = playableTrackIds(tracks);
    if (ids.length) void remote.execute({ type, trackIds: ids });
  };
  useEffect(() => {
    setCollectionBusy(null);
    return () => {
      collectionRequest.current?.abort();
      collectionRequest.current = null;
    };
  }, [view, detail]);
  const playCollection = async (kind: "album" | "playlist", id: string) => {
    if (loading || remote.busy || collectionRequest.current) return;
    const controller = new AbortController();
    collectionRequest.current = controller;
    setCollectionBusy(id);
    setError(null);
    try {
      const result = await musicRequest<{ tracks: MusicTrack[] }>(`/${kind === "album" ? "albums" : "playlists"}/${encodeURIComponent(id)}`, "GET", undefined, controller.signal);
      if (controller.signal.aborted) return;
      const trackIds = playableTrackIds(result.tracks);
      if (trackIds.length) await remote.execute({ type: "replace", trackIds });
      else setError(t("music.noPlayableTracks"));
    } catch (failure) {
      if (!controller.signal.aborted) setError(toErrorMessage(failure));
    } finally {
      if (collectionRequest.current === controller) {
        collectionRequest.current = null;
        setCollectionBusy(null);
      }
    }
  };

  async function shuffle(tracks: MusicTrack[]) {
    await remote.execute({ type: "mode", shuffle: true, repeat: remote.status?.repeat ?? "off" });
    await remote.execute({ type: "replace", trackIds: playableTrackIds(tracks) });
  }

  return { collectionBusy, playCollection, play, shuffle, remoteBusy: remote.busy };
}

export type MusicPlayback = ReturnType<typeof useMusicPlayback>;
