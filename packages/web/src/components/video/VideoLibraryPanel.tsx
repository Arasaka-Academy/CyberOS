import { Button as UiButton, EmptyState, Notice } from "@cyberos/ui";
import { MonitorPlay, Settings2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MediaRefreshAction } from "../media/MediaLibraryControls.js";
import { PlaybackTakeoverDialog } from "../playback/PlaybackTakeoverDialog.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "../workspace/PanelHeader.js";
import { PanelContentSkeleton } from "../workspace/ManagementSkeleton.js";
import { VideoCollections, VideoCollectionDialog, type CollectionAction } from "./VideoCollections.js";
import { VideoLibraryDetail } from "./VideoLibraryDetail.js";
import { VideoLibraryFilters } from "./VideoLibraryFilters.js";
import { VideoHomeRows, VideoPosters } from "./VideoPosters.js";
import { useVideoDetail } from "./useVideoDetail.js";
import { useVideoLibrary } from "./useVideoLibrary.js";
import { useVideoPlayback } from "./useVideoPlayback.js";

export { videoQueryWithFilters } from "./video-library.js";

export function VideoLibraryPanel({
  tv = false,
  onManage,
  requestedTitleId,
  onSearch,
  onCloseRequestedTitle,
}: {
  tv?: boolean;
  onManage?: () => void;
  requestedTitleId?: string | null;
  onSearch?: () => void;
  onCloseRequestedTitle?: (restoreSearch: boolean) => void;
}) {
  const { t } = useTranslation();
  const library = useVideoLibrary();
  const {
    view, setView, setQuery, busy, loading, error, reload, act, panelRef, contentRef,
    listMode, page, more, home, collections
  } = library;
  const selection = useVideoDetail({ ...library, tv }, requestedTitleId, onCloseRequestedTitle);
  const { detail, open, closeDetail, openCollection } = selection;
  const [collectionDialog, setCollectionDialog] = useState<CollectionAction | null>(null);
  const playback = useVideoPlayback(detail, act);
  return (
    <div
      ref={panelRef}
      className={`video-panel${tv ? " video-panel-tv" : ""}`}
      aria-busy={busy || loading}
    >
      <PanelHeader
        icon={<MonitorPlay size={22} />}
        title={t("video.title")}
        subtitle={tv ? t("playback.tvOutput") : t("video.subtitle")}
        actions={
          <PanelHeaderActions className="library-header-actions" label={t("video.library")}>
            <MediaRefreshAction mobilePrimary tvFocusable label={t("video.refresh")} busy={busy || loading} onRefresh={reload} />
            {!tv && onManage ? (
              <PanelHeaderAction label={t("video.manage")} onClick={onManage}>
                <Settings2 size={17} />
              </PanelHeaderAction>
            ) : null}
          </PanelHeaderActions>
        }
      />
      {!detail ? <VideoLibraryFilters tv={tv} onSearch={onSearch} library={library} /> : null}
      <nav className="video-navigation view-tabs" data-tv-region="navigation" aria-label={t("video.library")}>
        {(["home", "movie", "series", "collections", "watchlist"] as const).map(
          (tab) => (
            <UiButton variant="ghost"
              data-tv-focusable
              key={tab}
              aria-pressed={view === tab && !detail}
              aria-current={view === tab && !detail ? "page" : undefined}
              onClick={() => {
                closeDetail(false);
                setView(tab);
                setQuery((q) => {
                  const { collectionId: _collection, ...rest } = q;
                  return rest;
                });
              }} className="plain-button"
            >
              {t(`video.${tab}`)}
            </UiButton>
          ),
        )}
      </nav>
      {error ? (
        <Notice className="video-error" role="alert" tone="danger">
          {error}
        </Notice>
      ) : null}
      <div ref={contentRef} className="video-content">
        {detail ? (
          <VideoLibraryDetail tv={tv} library={library} selection={selection} play={playback.play} />
        ) : loading ? (
          <PanelContentSkeleton />
        ) : listMode ? (
          <>
            <VideoPosters titles={page.titles} open={open} />
            {!page.titles.length ? (
              <EmptyState className="video-empty">{t("video.empty")}</EmptyState>
            ) : null}
            {page.nextCursor ? (
              <UiButton variant="plain" data-tv-focusable disabled={busy} onClick={more} className="plain-button">
                {t("video.loadMore")}
              </UiButton>
            ) : null}
          </>
        ) : view === "collections" ? (
          <VideoCollections tv={tv} collections={collections} onOpen={openCollection} onEdit={setCollectionDialog} />
        ) : home ? (
          <VideoHomeRows home={home} open={open} onManage={tv ? undefined : onManage} />
        ) : null}
      </div>
      {collectionDialog ? (
        <VideoCollectionDialog dialog={collectionDialog} busy={busy} act={act} onClose={() => setCollectionDialog(null)} />
      ) : null}
      {playback.pending ? (
        <PlaybackTakeoverDialog
          title={t("music.takeoverTitle")}
          body={t("music.takeoverMusic")}
          busy={busy}
          onCancel={playback.cancel}
          onConfirm={playback.confirm}
        />
      ) : null}
    </div>
  );
}
