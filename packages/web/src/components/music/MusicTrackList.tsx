import { Button as UiButton, Card } from "@cyberos/ui";
import type { MusicPlaylistTrack, MusicTrack } from "@cyberos/shared";
import { ArrowDown, ArrowUp, Disc3, Heart, ListMusic, MoreHorizontal, Play, Plus, SkipForward, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { musicRequest } from "../../lib/music-api.js";
import { musicTime } from "../../lib/music-state.js";
import { useMobileBack } from "../../mobile/MobileNavigation.js";
import { MusicCover } from "./MusicCover.js";
import { focusMusicReorderRow } from "./music-focus.js";
import type { MusicLibrary } from "./useMusicLibrary.js";
import type { MusicPlayback } from "./useMusicPlayback.js";

export function useTrackActions({
  detail, loading, busy, content, action, resetContent, rowMenu, setRowMenu
}: MusicLibrary, setAddTrack: (track: MusicTrack) => void) {
  const [reorderFocus, setReorderFocus] = useState<{
    playlistId: string;
    itemId: string;
    trackId: string;
    index: number;
    direction: -1 | 1;
  } | null>(null);
  const menuRoot = useRef<HTMLDivElement | null>(null);
  const rowActionButtons = useRef(new Map<string, HTMLButtonElement>());
  const trackListRoot = useRef<HTMLDivElement | null>(null);
  useMobileBack(() => { if (!rowMenu) return false; setRowMenu(null); return true; }, 40);
  useEffect(() => {
    if (!reorderFocus || loading || busy) return;
    if (detail?.kind === "playlist" && detail.id === reorderFocus.playlistId) {
      const rows = Array.from(
        trackListRoot.current?.querySelectorAll<HTMLElement>(
          "[data-music-item-id]",
        ) ?? [],
      );
      const original = rows.find(
        (row) => row.dataset.musicItemId === reorderFocus.itemId,
      );
      // Playlist replacement regenerates entry IDs. The target position keeps
      // the selected occurrence identifiable even when a song appears twice.
      const moved = rows[reorderFocus.index];
      focusMusicReorderRow(
        original ??
          (moved?.dataset.musicTrackId === reorderFocus.trackId
            ? moved
            : undefined),
        reorderFocus.direction,
      );
    }
    setReorderFocus(null);
  }, [busy, detail, loading, reorderFocus]);
  useEffect(() => {
    if (!rowMenu) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (
        event instanceof MouseEvent &&
        menuRoot.current?.contains(event.target as Node)
      )
        return;
      if (event instanceof KeyboardEvent) rowActionButtons.current.get(rowMenu)?.focus();
      setRowMenu(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [rowMenu]);
  const openAdd = (track: MusicTrack, rowKey: string) => {
    // The menu item unmounts when the dialog opens. Transfer its focus to the
    // stable row trigger so useModalDialog can restore that opener on close.
    rowActionButtons.current.get(rowKey)?.focus();
    setRowMenu(null);
    setAddTrack(track);
  };
  const playlistReorder = (index: number, delta: -1 | 1) => {
    if (detail?.kind !== "playlist") return;
    const reordered = [...content.tracks];
    const [item] = reordered.splice(index, 1);
    if (!item) return;
    reordered.splice(index + delta, 0, item);
    let targetIndex = index;
    void action(async () => {
      await musicRequest(
        `/playlists/${encodeURIComponent(detail.id)}`,
        "PATCH",
        { trackIds: reordered.map((track) => track.id) },
      );
      targetIndex = index + delta;
      // Keep focus pending until the refreshed entry IDs are rendered.
      resetContent();
    }).finally(() =>
      setReorderFocus({
        playlistId: detail.id,
        itemId: (item as Partial<MusicPlaylistTrack>).playlistItemId ?? item.id,
        trackId: item.id,
        index: targetIndex,
        direction: delta,
      }),
    );
  };

  function removeTrack(playlistId: string, tracks: MusicTrack[], index: number) {
    setRowMenu(null);
    void action(() => musicRequest(`/playlists/${encodeURIComponent(playlistId)}`, "PATCH", {
      trackIds: tracks.filter((_entry, at) => at !== index).map((entry) => entry.id)
    }));
  }

  return { menuRoot, rowActionButtons, trackListRoot, openAdd, playlistReorder, removeTrack };
}

export function MusicTrackList({
  tracks, scope, library: { detail, loading, busy, rowMenu, setRowMenu, favorite, openDetail },
  playback: { remoteBusy, play },
  actions: { menuRoot, rowActionButtons, trackListRoot, openAdd, playlistReorder, removeTrack }
}: {
  tracks: MusicTrack[];
  scope: string;
  library: MusicLibrary;
  playback: MusicPlayback;
  actions: ReturnType<typeof useTrackActions>;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={detail ? "music-track-list" : "music-track-grid"}
      data-music-list-scope={scope}
      ref={detail?.kind === "playlist" ? trackListRoot : null}
    >
      {tracks.map((track, index) => {
        const itemId =
          (track as Partial<MusicPlaylistTrack>).playlistItemId ?? track.id;
        const rowKey = JSON.stringify([scope, itemId]);
        return (
          <MusicTrackSurface card={!detail}
            key={rowKey}
            className={`music-track${!detail ? " music-track-card" : ""}${track.missing ? " is-missing" : ""}`}
            data-music-item-id={itemId}
            data-music-track-id={track.id}
          >
            <UiButton iconOnly variant="plain"
              type="button"
              className="plain-button music-track-play"
              disabled={track.missing || loading}
              aria-disabled={remoteBusy || undefined}
              aria-label={t("music.playTrack", { title: track.title })}
              data-tooltip={t("music.playTrack", { title: track.title })}
              onClick={() => { if (!remoteBusy) play(tracks.slice(index)); }}
            >
              {!detail ? <MusicCover coverKey={track.coverKey} /> : null}<Play size={15} />
            </UiButton>
            <div
              className="music-track-copy"
              tabIndex={detail?.kind === "playlist" ? -1 : undefined}
              data-music-reorder-title=""
            >
              <strong data-tooltip={track.title}>{track.title}</strong>
              <span>
                {track.artists.join(" · ") || t("music.unknownArtist")}
                {track.missing ? ` · ${t("music.missing")}` : ""}
              </span>
            </div>
            {detail ? <UiButton variant="ghost"
              type="button"
              className="plain-button music-track-album"
              data-tooltip={track.album}
              onClick={() => openDetail("album", track.albumId, track.album)}
            >
              {track.album}
            </UiButton> : null}
            <span className="music-track-duration">
              {musicTime(track.durationSeconds)}
            </span>
            <UiButton iconOnly variant="plain"
              type="button"
              disabled={busy}
              className="plain-button music-track-favorite"
              aria-label={t("music.favorite")}
              data-tooltip={t("music.favorite")}
              aria-pressed={track.favorite}
              onClick={() => favorite("track", track)}
            >
              <Heart
                size={15}
                fill={track.favorite ? "currentColor" : "none"}
              />
            </UiButton>
            {detail?.kind === "playlist" ? (
              <>
                <UiButton iconOnly variant="plain"
                  type="button"
                  disabled={loading || busy || index === 0}
                  onClick={() => playlistReorder(index, -1)}
                  className="plain-button music-track-reorder"
                  aria-label={t("music.moveUp")}
                  data-tooltip={t("music.moveUp")}
                  data-music-reorder="up"
                >
                  <ArrowUp size={14} />
                </UiButton>
                <UiButton iconOnly variant="plain"
                  type="button"
                  disabled={loading || busy || index === tracks.length - 1}
                  onClick={() => playlistReorder(index, 1)}
                  className="plain-button music-track-reorder"
                  aria-label={t("music.moveDown")}
                  data-tooltip={t("music.moveDown")}
                  data-music-reorder="down"
                >
                  <ArrowDown size={14} />
                </UiButton>
              </>
            ) : null}
            <div
              className="music-row-menu"
              ref={rowMenu === rowKey ? menuRoot : null}
            >
              <UiButton iconOnly variant="plain"
                ref={(button) => {
                  if (button) rowActionButtons.current.set(rowKey, button);
                  else rowActionButtons.current.delete(rowKey);
                }}
                type="button"
                aria-label={t("music.trackActions")}
                data-tooltip={t("music.trackActions")}
                aria-expanded={rowMenu === rowKey}
                onClick={() => setRowMenu(rowMenu === rowKey ? null : rowKey)} className="plain-button"
              >
                <MoreHorizontal size={17} />
              </UiButton>
              {rowMenu === rowKey ? (
                <div className="music-track-actions">
                  <UiButton variant="plain" type="button" className="plain-button music-menu-favorite" aria-pressed={track.favorite} disabled={busy} onClick={() => favorite("track", track)}>
                    <Heart size={14} fill={track.favorite ? "currentColor" : "none"} />{t("music.favorite")}
                  </UiButton>
                  <UiButton variant="plain" type="button" className="plain-button music-menu-album" onClick={() => openDetail("album", track.albumId, track.album)}>
                    <Disc3 size={14} />{t("music.openAlbum")}
                  </UiButton>
                  <UiButton variant="plain"
                    type="button"
                    disabled={track.missing || remoteBusy || loading}
                    onClick={() => {
                      play([track], "insert-next");
                      setRowMenu(null);
                    }} className="plain-button"
                  >
                    <SkipForward size={14} />
                    {t("music.playNext")}
                  </UiButton>
                  <UiButton variant="plain"
                    type="button"
                    disabled={track.missing || remoteBusy || loading}
                    onClick={() => {
                      play([track], "append");
                      setRowMenu(null);
                    }} className="plain-button"
                  >
                    <ListMusic size={14} />
                    {t("music.append")}
                  </UiButton>
                  <UiButton variant="plain" type="button" onClick={() => openAdd(track, rowKey)} className="plain-button">
                    <Plus size={14} />
                    {t("music.addToPlaylist")}
                  </UiButton>
                  {detail?.kind === "playlist" ? (
                    <UiButton variant="plain"
                      type="button"
                      onClick={() => removeTrack(detail.id, tracks, index)} className="plain-button"
                    >
                      <Trash2 size={14} />
                      {t("music.remove")}
                    </UiButton>
                  ) : null}
                </div>
              ) : null}
            </div>
          </MusicTrackSurface>
        );
      })}
    </div>
  );
}

function MusicTrackSurface({ card, children, ...props }: {
  card: boolean;
  children: React.ReactNode;
  className: string;
  "data-music-item-id": string;
  "data-music-track-id": string;
}) {
  return card ? <Card padding="none" {...props}>{children}</Card> : <div {...props}>{children}</div>;
}
