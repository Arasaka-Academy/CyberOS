import { Button as UiButton } from "@cyberos/ui";
import { ArrowLeft, Check, Heart, ListPlus, MonitorPlay, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { setEpisodeState, setVideoState } from "../../lib/video-api.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { VideoLibraryManagement } from "./VideoLibraryManagement.js";
import { VideoArtwork } from "./VideoPosters.js";
import { videoFiles } from "./video-library.js";
import type { VideoDetail } from "./useVideoDetail.js";
import type { VideoLibrary } from "./useVideoLibrary.js";
import type { useVideoPlayback } from "./useVideoPlayback.js";

export function VideoLibraryDetail({
  tv, library, selection: { detail, season, setSeason, selected, setSelected, closeDetail, updateDetail }, play
}: {
  tv: boolean;
  library: VideoLibrary;
  selection: VideoDetail;
  play: ReturnType<typeof useVideoPlayback>["play"];
}) {
  const { t } = useTranslation();
  if (!detail) return null;
  const { busy } = library;
  const files = videoFiles(detail);
  const file = files.find((file) => file.id === selected);
  const changeState = (patch: Parameters<typeof setVideoState>[1]) => updateDetail(() => setVideoState(detail.id, patch));
  return (
    <article className="video-detail">
      <UiButton variant="plain" className="plain-button video-back" data-tv-focusable onClick={() => closeDetail()}>
        <ArrowLeft size={17} />
        {t("video.back")}
      </UiButton>
      <div className="video-detail-main">
        <VideoArtwork title={detail} />
        <div data-tv-region="detail">
          <h2>{detail.title}</h2>
          <p className="video-meta metadata">
            {[
              detail.year,
              detail.runtimeMinutes
                ? t("video.minutes", { count: detail.runtimeMinutes })
                : null,
              detail.rating === null
                ? null
                : `★ ${detail.rating.toFixed(1)}`,
              ...detail.genres,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p>{detail.overview ?? t("video.noOverview")}</p>
          <div className="video-actions">
            <UiButton variant="plain"
              data-tv-focusable
              disabled={busy}
              aria-pressed={detail.personal.favorite}
              onClick={() =>
                changeState({ favorite: !detail.personal.favorite })
              } className="plain-button"
            >
              <Heart size={17} />
              {t("video.favorites")}
            </UiButton>
            <UiButton variant="plain"
              data-tv-focusable
              disabled={busy}
              aria-pressed={detail.personal.watchlist}
              onClick={() =>
                changeState({ watchlist: !detail.personal.watchlist })
              } className="plain-button"
            >
              <ListPlus size={17} />
              {t("video.watchlist")}
            </UiButton>
            <UiButton variant="plain"
              data-tv-focusable
              disabled={busy}
              aria-pressed={detail.watched}
              onClick={() => changeState({ watched: !detail.watched })} className="plain-button"
            >
              <Check size={17} />
              {t("video.watched")}
            </UiButton>
          </div>
          <div className="video-actions">
            {file ? (
              <>
                <UiButton variant="primary"
                  className="primary-button"
                  data-tv-detail-primary={tv || undefined}
                  data-tv-focusable
                  disabled={busy}
                  onClick={() => play(file, tv)}
                >
                  <Play size={17} />
                  {tv ? t("video.playTv") : t("video.playBrowser")}
                </UiButton>
                {!tv ? (
                  <UiButton variant="plain"
                    data-tv-focusable
                    disabled={busy}
                    onClick={() => play(file, true)} className="plain-button"
                  >
                    <MonitorPlay size={17} />
                    {t("video.playTv")}
                  </UiButton>
                ) : null}
              </>
            ) : (
              <p>{t("video.fileUnavailable")}</p>
            )}
          </div>
          {file ? (
            <div className="video-version">
              <span>{t("video.version")}</span>
              <CustomSelect
                ariaLabel={t("video.version")}
                value={selected}
                onChange={setSelected}
                options={files
                  .filter((f) => f.episodeId === file.episodeId)
                  .map((f, index) => ({ value: f.id, label: tv ? [`${t("video.version")} ${index + 1}`, ...(detail.technical[f.id] ?? []).filter(track => track.type === "video" && track.height).map(track => `${track.height}p`), f.videoCodec, `${(f.sizeBytes / 1024 ** 3).toFixed(1)} GB`].filter(Boolean).join(" · ") : f.name }))}
              />
              <small>
                {[
                  file.container,
                  file.videoCodec,
                  file.audioCodec,
                  ...(detail.technical[file.id] ?? [])
                    .filter((track) => track.type === "video")
                    .flatMap((track) => [
                      track.width && track.height
                        ? `${track.width}×${track.height}`
                        : null,
                      track.hdr ? "HDR" : null,
                    ]),
                  `${(file.sizeBytes / 1024 ** 3).toFixed(1)} GB`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              {tv ? <details className="tv-file-details">
                <summary data-tv-focusable>{t("tv.fileDetails")}</summary>
                <p>{file.name}</p>
                <p>{file.relativePath}</p>
                {(detail.technical[file.id] ?? []).map((track, index) => <p key={index}>{[track.type, track.codec, track.width && track.height ? `${track.width}×${track.height}` : null, track.language, track.title, track.hdr ? "HDR" : null].filter(Boolean).join(" · ")}</p>)}
              </details> : null}
            </div>
          ) : null}
        </div>
      </div>
      {detail.seasons.length ? (
        <section className="video-seasons" data-tv-region="episodes">
          <nav data-tv-region="seasons">
            {detail.seasons.map((s) => (
              <UiButton variant="ghost"
                data-tv-focusable
                key={s.id}
                aria-pressed={season === s.seasonNumber}
                onClick={() => setSeason(s.seasonNumber)} className="plain-button"
              >
                {s.name ?? `${t("video.season")} ${s.seasonNumber}`}
              </UiButton>
            ))}
          </nav>
          {detail.seasons
            .find((s) => s.seasonNumber === season)
            ?.episodes.map((e) => {
              const watched = detail.episodeWatched[e.id] ?? e.files.some((f) => detail.fileProgress[f.id]?.completed);
              return (
                <div
                  key={e.id}
                  className={`video-episode${e.files.some((f) => f.id === selected) ? " is-selected" : ""}`}
                >
                  <UiButton variant="ghost"
                    data-tv-focusable
                    disabled={busy || !e.files.length}
                    onClick={() => {
                      const episodeFile = e.files.find((f) => f.id === selected) ?? e.files[0];
                      if (!episodeFile) return;
                      setSelected(episodeFile.id);
                      if (tv) play(episodeFile, true);
                    }} className="plain-button"
                  >
                    <span>{String(e.episodeNumber).padStart(2, "0")}</span>
                    <span>
                      <strong>
                        {e.name ??
                          `${t("video.episode")} ${e.episodeNumber}`}
                      </strong>
                      <small>{e.overview}</small>
                    </span>
                    <Play size={17} />
                  </UiButton>
                  <UiButton iconOnly variant="plain"
                    data-tv-focusable
                    disabled={busy}
                    aria-label={t("video.watched")}
                    data-tooltip={t("video.watched")}
                    aria-pressed={watched}
                    onClick={() => updateDetail(() => setEpisodeState(e.id, !watched))}
                    className="plain-button"
                  >
                    <Check size={17} />
                  </UiButton>
                </div>
              );
            })}
        </section>
      ) : null}
      {detail.credits.length ? (
        <section>
          <h3>{t("video.credits")}</h3>
          <p>
            {detail.credits
              .map((c) => `${c.name} · ${c.role}`)
              .join(" / ")}
          </p>
        </section>
      ) : null}
      {!tv ? <VideoLibraryManagement key={detail.id} detail={detail} library={library} updateDetail={updateDetail} /> : null}
    </article>
  );
}
