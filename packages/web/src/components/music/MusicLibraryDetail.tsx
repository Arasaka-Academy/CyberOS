import { Button as UiButton } from "@cyberos/ui";
import type { MusicAlbum, MusicTrack } from "@cyberos/shared";
import { ArrowLeft, Play, Plus, Shuffle, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { groupByDisc } from "./music-library.js";
import { MusicCover, MusicPlaylistCover } from "./MusicCover.js";
import type { MusicLibrary } from "./useMusicLibrary.js";
import type { MusicPlayback } from "./useMusicPlayback.js";

export function MusicLibraryDetail({
  library: { detail, content, backButton, closeDetail, loading, loadCollectionMore },
  playback: { remoteBusy, play, shuffle }, albumGrid, trackList, onRename, setConfirmDelete
}: {
  library: MusicLibrary;
  playback: MusicPlayback;
  albumGrid: (albums: MusicAlbum[]) => ReactNode;
  trackList: (tracks: MusicTrack[], scope: string) => ReactNode;
  onRename: () => void;
  setConfirmDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  if (!detail) return null;
  const discs = detail.kind === "album" ? groupByDisc(content.tracks) : [];
  return (
    <>
      <UiButton variant="plain"
        className="plain-button music-back"
        ref={backButton}
        type="button"
        onClick={closeDetail}
      >
        <ArrowLeft size={16} />
        {t("music.back")}
      </UiButton>
      <header className="music-detail-header">
        {detail.kind === "playlist" ? <MusicPlaylistCover id={detail.id} /> : <MusicCover
          coverKey={
            content.albums[0]?.coverKey ??
            content.artists[0]?.coverKey ??
            null
          }
        />}
        <div>
          <small>{t(`music.kind.${detail.kind}`)}</small>
          <h3>{detail.title}</h3>
          <p>
            {detail.kind === "album"
              ? content.albums[0]?.artists.join(" · ")
              : t("music.trackCount", { count: content.tracks.length })}
          </p>
          <div className="music-detail-actions">
            <UiButton variant="primary"
              className="primary-button"
              type="button"
              disabled={loading || remoteBusy || !content.tracks.length}
              onClick={() => play(content.tracks)}
            >
              <Play size={15} />
              {t("music.play")}
            </UiButton>
            <UiButton variant="plain"
              type="button"
              disabled={loading || remoteBusy || !content.tracks.length}
              onClick={() => void shuffle(content.tracks)} className="plain-button"
            >
              <Shuffle size={15} />
              {t("music.shuffle")}
            </UiButton>
            <UiButton variant="plain"
              type="button"
              disabled={loading || remoteBusy || !content.tracks.length}
              onClick={() => play(content.tracks, "append")} className="plain-button"
            >
              <Plus size={15} />
              {t("music.append")}
            </UiButton>
            {detail.kind === "playlist" ? (
              <>
                <UiButton variant="plain"
                  type="button"
                  onClick={onRename} className="plain-button"
                >
                  {t("music.rename")}
                </UiButton>
                <UiButton variant="plain"
                  type="button"
                  onClick={() =>
                    setConfirmDelete(detail.id)
                  } className="plain-button"
                >
                  <Trash2 size={15} />
                  {t("common.actions.delete")}
                </UiButton>
              </>
            ) : null}
          </div>
        </div>
      </header>
      {detail.kind === "artist" ? (
        <>
          {albumGrid(content.albums)}
          {content.albumsNextCursor ? (
            <UiButton variant="plain"
              type="button"
              className="plain-button music-load-more"
              disabled={loading}
              onClick={() => void loadCollectionMore("albums")}
            >
              {t("music.loadMoreAlbums")}
            </UiButton>
          ) : null}
        </>
      ) : null}
      {discs.length > 1
        ? discs.map(([disc, tracks]) => (
          <section key={disc}>
            <h4 className="music-section-title">{t("music.disc", { number: disc })}</h4>
            {trackList(tracks, `album:${detail.id}:disc:${disc}`)}
          </section>
        ))
        : trackList(content.tracks, `${detail.kind}:${detail.id}`)}
      {detail.kind === "artist" && content.tracksNextCursor ? (
        <UiButton variant="plain"
          type="button"
          className="plain-button music-load-more"
          disabled={loading}
          onClick={() => void loadCollectionMore("tracks")}
        >
          {t("music.loadMoreTracks")}
        </UiButton>
      ) : null}
    </>
  );
}
