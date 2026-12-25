import { Button as UiButton } from "@cyberos/ui";
import { Check, LoaderCircle, Play } from "lucide-react";
import { useRef, useEffect, useMemo, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoQueryAsset } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { groupPhotosByDate, photoAspectRatio, photoMediaKindForAsset, shouldAutoLoadPhotos } from "./photo-library.js";

export function PhotoTimeline({
  photos, locale, selectedIds, openLightbox, toggleSelection, libraryContentRef,
  pagination: { loadMore, loadingMore, nextCursor, paginationError }
}: {
  photos: PhotoQueryAsset[];
  locale: SupportedLocale;
  selectedIds: Set<string>;
  openLightbox: (photo: PhotoQueryAsset, trigger: HTMLElement) => void;
  toggleSelection: (id: string) => void;
  libraryContentRef: RefObject<HTMLDivElement | null>;
  pagination: { nextCursor: string | null; loadingMore: boolean; paginationError: string | null; loadMore: () => Promise<void> };
}) {
  const { t } = useTranslation();
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const groupedPhotos = useMemo(() => groupPhotosByDate(photos, locale), [locale, photos]);
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined" || !shouldAutoLoadPhotos({
      view: "timeline",
      nextCursor,
      loadingMore,
      paginationError
    })) return undefined;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    }, { root: null, rootMargin: "320px 0px", threshold: 0.01 });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore, loadingMore, nextCursor, paginationError]);

  return (
    <div className="photo-timeline">
      {groupedPhotos.map((group) => (
        <section className="photo-day" key={group.key} aria-labelledby={`photo-day-${group.key}`}>
          <header><h3 id={`photo-day-${group.key}`}>{group.label}</h3><span>{formatLocaleNumber(group.photos.length, locale)}</span></header>
          <div className="photo-wall">
            {group.photos.map((photo) => {
              const isSelected = selectedIds.has(photo.id);
              const mediaKind = photoMediaKindForAsset(photo);
              const aspectRatio = photoAspectRatio(photo.width, photo.height);
              return (
                <article className={`ui-card photo-tile${isSelected ? " is-selected" : ""}`} key={photo.id} style={{ aspectRatio }}>
                  <UiButton variant="ghost" className="photo-open" type="button" onClick={(event) => openLightbox(photo, event.currentTarget)} aria-label={t("workspace.photos.openPhoto", { name: photo.name })}>
                    <PhotoThumbnail photo={photo} scrollRoot={libraryContentRef} />
                    {mediaKind === "video" ? <span className="photo-media-badge is-video" aria-hidden="true"><Play size={13} fill="currentColor" /></span> : null}
                    {mediaKind === "raw" ? <span className="photo-media-badge is-raw" aria-hidden="true">RAW</span> : null}
                    <span className="photo-name">{photo.name}</span>
                  </UiButton>
                  <UiButton variant="ghost" className="photo-select" type="button" aria-pressed={isSelected} onClick={() => toggleSelection(photo.id)} aria-label={isSelected ? t("workspace.photos.deselectPhoto", { name: photo.name }) : t("workspace.photos.selectPhoto", { name: photo.name })}>
                    {isSelected ? <Check aria-hidden="true" size={14} /> : <span aria-hidden="true" />}
                  </UiButton>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {nextCursor || paginationError ? (
        <div ref={loadMoreSentinelRef} className="photo-pagination-sentinel" aria-live="polite">
          {paginationError ? (
            <div className="photo-pagination-error" role="alert">
              <span data-tooltip={paginationError}>{t("workspace.photos.loadMoreFailed")}</span>
              <UiButton variant="secondary" className="secondary-button" type="button" onClick={() => void loadMore()}>{t("workspace.photos.retryLoadMore")}</UiButton>
            </div>
          ) : loadingMore ? (
            <span role="status"><LoaderCircle className="is-spinning" aria-hidden="true" size={15} />{t("workspace.photos.loadingMore")}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function PhotoThumbnail({ photo, scrollRoot }: {
  photo: PhotoQueryAsset;
  scrollRoot: RefObject<HTMLDivElement | null>;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const source = `/api/photos/${encodeURIComponent(photo.id)}/thumbnail`;
  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (active && entries.some((entry) => entry.isIntersecting)) {
        image.src = source;
        observer.disconnect();
      }
    }, { root: scrollRoot.current, rootMargin: "160px 0px" });
    observer.observe(image);
    return () => {
      active = false;
      observer.disconnect();
      // Detached images otherwise keep downloading and delay the next panel.
      image.removeAttribute("src");
    };
  }, [scrollRoot, source]);
  return <img ref={imageRef} alt="" loading="lazy" decoding="async" fetchPriority="low"
    width={photo.width && photo.width > 0 ? photo.width : 1}
    height={photo.height && photo.height > 0 ? photo.height : 1} />;
}
