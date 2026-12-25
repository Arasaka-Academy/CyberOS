import { Button as UiButton, EmptyState, Notice, Section } from "@cyberos/ui";
import type { MusicAlbum, MusicArtist, MusicTrack } from "@cyberos/shared";
import { Disc3, Music2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { musicTime } from "../../lib/music-state.js";
import { PanelHeader, PanelHeaderActions } from "../workspace/PanelHeader.js";
import { MediaRefreshAction } from "../media/MediaLibraryControls.js";
import { MusicHome as MusicHomeView } from "./MusicHome.js";
import { MusicMediaCard } from "./MusicMediaCard.js";
import { MusicLibrarySkeleton } from "./MusicLibrarySkeleton.js";
import { MusicLibraryDetail } from "./MusicLibraryDetail.js";
import { MusicLibraryFilters } from "./MusicLibraryFilters.js";
import { MusicPlaylistDialogs, usePlaylistDialogs } from "./MusicPlaylistDialogs.js";
import { useMusicRemote } from "./MusicProvider.js";
import { MusicTrackList, useTrackActions } from "./MusicTrackList.js";
import { useMusicLibrary } from "./useMusicLibrary.js";
import { useMusicPlayback } from "./useMusicPlayback.js";

export function MusicLibraryPanel({
  onOpenSettings,
}: {
  onOpenSettings: () => void;
}) {
  const { t } = useTranslation();
  const remote = useMusicRemote();
  const model = useMusicLibrary(remote.libraryVersion);
  const {
    detail, view, contentRef, content, sources, library, loading, busy, empty, error, reload,
    openDetail, showView, favorite, loadMore, loadCollectionMore
  } = model;
  const playback = useMusicPlayback(model, remote);
  const { play, playCollection, collectionBusy } = playback;
  const dialogs = usePlaylistDialogs();
  const trackActions = useTrackActions(model, dialogs.setAddTrack);
  const albumGrid = (albums: MusicAlbum[]) => <div className="music-media-grid">
    {albums.map(album => <MusicMediaCard key={album.id} kind="album" id={album.id} title={album.title} subtitle={album.artists.join(" · ") || t("music.unknownArtist")} metadata={`${album.year ?? "—"} · ${t("music.trackCount", { count: album.trackCount })}`} coverKey={album.coverKey} favorite={album.favorite} disabled={busy} onFavorite={() => favorite("album", album)} onOpen={() => openDetail("album", album.id, album.title)} onPlay={() => void playCollection("album", album.id)} playDisabled={loading || remote.busy || collectionBusy !== null || !album.trackCount} playing={collectionBusy === album.id} />)}
  </div>;
  const artistGrid = (artists: MusicArtist[]) => <div className="music-media-grid">
    {artists.map(artist => <MusicMediaCard key={artist.id} kind="artist" id={artist.id} title={artist.name} metadata={t("music.artistCounts", { albums: artist.albumCount, tracks: artist.trackCount })} coverKey={artist.coverKey} favorite={artist.favorite} disabled={busy} onFavorite={() => favorite("artist", artist)} onOpen={() => openDetail("artist", artist.id, artist.name)} />)}
  </div>;
  const trackList = (tracks: MusicTrack[], scope: string) => (
    <MusicTrackList tracks={tracks} scope={scope} library={model} playback={playback} actions={trackActions} />
  );
  const sections = {
    albums: { render: () => albumGrid(content.albums), label: t("music.loadMoreAlbums") },
    artists: { render: () => artistGrid(content.artists), label: t("music.loadMoreArtists") },
    tracks: { render: () => trackList(content.tracks, `view:${view}`), label: t("music.loadMoreTracks") }
  };
  const initialLoading = loading && empty;
  return (
    <section className="music-panel">
      <PanelHeader
        icon={<Music2 size={21} />}
        title="Music"
        subtitle={t("music.subtitle")}
        actions={
          <PanelHeaderActions className="library-header-actions" label={t("music.libraryActions")}>
            <MediaRefreshAction mobilePrimary label={t("common.actions.refresh")} busy={loading} onRefresh={() => {
              reload();
              void remote.refresh();
            }} />
          </PanelHeaderActions>
        }
      />
      <MusicLibraryFilters model={model} />
      <nav className="music-tabs view-tabs" aria-label={t("music.navigation")}>
        {(["home", "albums", "artists", "tracks", "playlists"] as const).map(
          (tab) => (
            <UiButton variant="ghost"
              key={tab}
              type="button"
              aria-current={view === tab && !detail ? "page" : undefined}
              className={`plain-button ${view === tab && !detail ? "is-active" : ""}`}
              onClick={() => showView(tab)}
            >
              {t(`music.views.${tab}`)}
            </UiButton>
          ),
        )}
      </nav>
      <div ref={contentRef} className="music-content" aria-busy={loading}>
        {error ? (
          <Notice className="music-error" role="alert" tone="danger" actions={<><UiButton variant="plain" type="button" onClick={reload} className="plain-button">
              {t("common.actions.refresh")}
            </UiButton></>}>
            {error}

          </Notice>
        ) : null}
        {remote.error ? (
          <div className="music-inline-state" role="status">
            <Music2 size={16} aria-hidden="true" />
            {t("music.playerUnavailable")}
          </div>
        ) : null}
        {library?.scans.some((scan) => scan.status === "failed") ? (
          <UiButton variant="plain"
            className="plain-button music-scan-warning"
            type="button"
            onClick={onOpenSettings}
          >
            {t("music.scanNeedsAttention")}
          </UiButton>
        ) : null}
        {detail && !initialLoading ? (
          <MusicLibraryDetail
            library={model} playback={playback} albumGrid={albumGrid} trackList={trackList}
            onRename={() => dialogs.setNameDialog("rename")} setConfirmDelete={dialogs.setConfirmDelete}
          />
        ) : null}
        {!detail && view === "home" && content.home ? (
          <MusicHomeView home={content.home} renderAlbums={albumGrid} renderTracks={trackList} onView={showView} onFavorites={() => showView("tracks", true)} onSettings={onOpenSettings} onPlayTracks={play} onPlayCollection={(kind, id) => void playCollection(kind, id)} onOpenPlaylist={playlist => openDetail("playlist", playlist.id, playlist.name)} collectionBusy={collectionBusy} />
        ) : null}
        {!detail && !initialLoading && (["albums", "artists", "tracks"] as const).map(kind => {
          if (view !== "search" && view !== kind) return null;
          const section = sections[kind];
          return (
            <Section key={kind} className="music-section" title={view === "search" ? t(`music.views.${kind}`) : ""}
              actions={view === "search" && content[`${kind}NextCursor`] ? (
                <UiButton variant="plain" type="button" disabled={loading}
                  onClick={() => void loadCollectionMore(kind)} className="plain-button">
                  {section.label}
                </UiButton>
              ) : null}
            >
              {section.render()}
            </Section>
          );
        })}
        {!detail && !initialLoading && view === "playlists" ? (
          <>
            <div className="music-section-heading">
              <h3>{t("music.views.playlists")}</h3>
              <UiButton variant="plain" type="button" onClick={() => dialogs.setNameDialog("create")} className="plain-button">
                <Plus size={16} />
                {t("music.newPlaylist")}
              </UiButton>
            </div>
            <div className="music-media-grid">
              {content.playlists.map(playlist => <MusicMediaCard key={playlist.id} kind="playlist" id={playlist.id} title={playlist.name} metadata={`${t("music.trackCount", { count: playlist.trackCount })} · ${musicTime(playlist.durationSeconds)}`} onOpen={() => openDetail("playlist", playlist.id, playlist.name)} onPlay={() => void playCollection("playlist", playlist.id)} playDisabled={loading || remote.busy || collectionBusy !== null || !playlist.trackCount} playing={collectionBusy === playlist.id} />)}
            </div>
          </>
        ) : null}
        {!loading && !content.home && sources.length === 0 ? (
          <EmptyState className="music-empty" icon={<Disc3 size={42} aria-hidden="true" />} title={t("music.emptyTitle")} description={t("music.emptyBody")} actions={<><UiButton variant="primary"
              className="primary-button"
              type="button"
              onClick={onOpenSettings}
            >
              {t("music.manageLibrary")}
            </UiButton></>} />
        ) : !loading &&
          empty ? (
          <EmptyState className="music-empty">{t("music.noResults")}</EmptyState>
        ) : null}
        {loading && empty ? <MusicLibrarySkeleton view={view} detail={detail} /> : null}
        {content.nextCursor && !detail ? (
          <UiButton variant="plain"
            className="plain-button music-load-more"
            type="button"
            disabled={loading}
            onClick={() => void loadMore()}
          >
            {t("music.loadMore")}
          </UiButton>
        ) : null}
      </div>
      <MusicPlaylistDialogs dialogs={dialogs} library={model} />
    </section>
  );
}
