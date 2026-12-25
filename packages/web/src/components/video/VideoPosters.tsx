import { Button as UiButton, EmptyState } from "@cyberos/ui";
import type { MediaTitleSummary, VideoHome } from "@cyberos/shared";
import { Check, Film } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MediaArtwork } from "../media/MediaArtwork.js";

type OpenVideo = (title: MediaTitleSummary, preferred?: string) => void;

export function VideoHomeRows({ home, open, onManage }: {
  home: VideoHome;
  open: OpenVideo;
  onManage: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const rows = [
    ["continue", home.continueWatching],
    ["upNext", home.upNext.map((n) => n.title)],
    ["recent", home.recentlyAdded],
    ["watchlist", home.watchlist]
  ] as const;
  return (
    <>
      {rows.map(([name, titles]) => titles.length ? (
        <section className="video-home-row" key={name}>
          <h3>{t(`video.${name}`)}</h3>
          <VideoPosters titles={titles} open={name === "upNext"
            ? (title) => open(title, home.upNext.find((next) => next.title.id === title.id)?.fileId)
            : open} />
        </section>
      ) : null)}
      {!home.recentlyAdded.length ? (
        <EmptyState className="video-empty" icon={<Film size={42} />} title={t("video.empty")}>
          {onManage ? (
            <UiButton variant="plain" onClick={onManage} className="plain-button">{t("video.manage")}</UiButton>
          ) : null}
        </EmptyState>
      ) : null}
    </>
  );
}

export function VideoPosters({ titles, open }: { titles: MediaTitleSummary[]; open: OpenVideo }) {
  return (
    <div className="video-poster-wall" data-tv-region="grid">
      {titles.map((title) => <VideoPoster key={title.id} title={title} onOpen={() => open(title)} />)}
    </div>
  );
}

export function VideoArtwork({ title }: { title: MediaTitleSummary }) {
  const src = title.posterKey
    ? `/api/media/titles/${encodeURIComponent(title.id)}/artwork/poster?v=${encodeURIComponent(title.posterKey)}`
    : undefined;
  return (
    <div className="video-artwork">
      <MediaArtwork src={src} fallback={<Film size={36} aria-hidden="true" />} />
    </div>
  );
}

function VideoPoster({
  title,
  onOpen,
}: {
  title: MediaTitleSummary;
  onOpen: () => void;
}) {
  return (
    <UiButton variant="ghost" data-tv-focusable data-tv-title={title.id} className="plain-button ui-card video-poster" onClick={onOpen}>
      <VideoArtwork title={title} />
      <strong>{title.title}</strong>
      <small>
        {title.year ?? "—"}
        {title.progress?.completed ? <Check size={13} /> : null}
      </small>
      {title.progress?.durationSeconds && !title.progress.completed ? (
        <progress
          value={title.progress.positionSeconds}
          max={title.progress.durationSeconds}
          aria-label={title.title}
        />
      ) : null}
    </UiButton>
  );
}
