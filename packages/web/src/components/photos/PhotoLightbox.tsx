import { Button as UiButton, DialogHeader } from "@cyberos/ui";
import { ChevronLeft, ChevronRight, Download, LoaderCircle, Maximize2, Minus, Plus, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { getPhotoMetadata, getPhotoRecord, type PhotoMetadataDetail, type PhotoQueryAsset } from "../../api.js";
import { formatBytes } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { toErrorMessage } from "../../lib/format.js";
import { useMobileBack, useAppViewState } from "../../mobile/MobileNavigation.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { useModalDialog } from "../workspace/useModalDialog.js";
import { photoMediaKindForAsset } from "./photo-library.js";

export function usePhotoPreview() {
  const [lightboxId, setLightboxId] = useAppViewState<string | null>("photos.detail", null);
  useMobileBack(() => { if (!lightboxId) return false; setLightboxId(null); return true; }, 30);

  function openLightbox(photo: PhotoQueryAsset, trigger: HTMLElement) {
    // Preserve the opener for useModalDialog even where a pointer click does not focus a button.
    if (document.activeElement !== trigger) trigger.focus({ preventScroll: true });
    setLightboxId(photo.id);
  }

  return { lightboxId, setLightboxId, openLightbox };
}

export function PhotoLightbox({
  preview: { lightboxId, setLightboxId },
  photos, initialLoadComplete, locale, onNotifyError
}: {
  preview: ReturnType<typeof usePhotoPreview>;
  photos: PhotoQueryAsset[];
  initialLoadComplete: boolean;
  locale: SupportedLocale;
  onNotifyError: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const [restoredLightbox, setRestoredLightbox] = useState<PhotoQueryAsset | null>(null);
  const [zoom, setZoom] = useState(1);
  const lightboxIndex = lightboxId ? photos.findIndex((photo) => photo.id === lightboxId) : -1;
  const lightboxPhoto = lightboxIndex >= 0 ? photos[lightboxIndex] ?? null : restoredLightbox?.id === lightboxId ? restoredLightbox : null;
  const lightboxMediaKind = lightboxPhoto ? photoMediaKindForAsset(lightboxPhoto) : null;
  const lightboxRef = useModalDialog<HTMLDivElement>(() => setLightboxId(null), false, Boolean(lightboxPhoto));

  useEffect(() => {
    if (!lightboxId || lightboxIndex >= 0 || !initialLoadComplete) return;
    let live = true;
    void getPhotoRecord(lightboxId).then((asset) => { if (live) setRestoredLightbox(asset); }).catch(() => { if (live) setLightboxId(null); });
    return () => { live = false; };
  }, [initialLoadComplete, lightboxId, lightboxIndex]);

  useEffect(() => {
    if (!lightboxPhoto) return undefined;
    setZoom(1);
    const frame = window.requestAnimationFrame(() => lightboxRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [lightboxPhoto?.id, lightboxRef]);

  function showAdjacent(offset: number) {
    const next = photos[lightboxIndex + offset];
    if (!next) return;
    setLightboxId(next.id);
  }

  function handleLightboxKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null;
    if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && target?.closest("video")) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showAdjacent(-1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      showAdjacent(1);
      return;
    }
  }

  if (!lightboxPhoto) return null;
  return (
    <ModalPortal className="photo-lightbox-backdrop" role="presentation" onMouseDown={(event) => event.currentTarget === event.target && setLightboxId(null)}>
      <div ref={lightboxRef} className="photo-lightbox" role="dialog" aria-modal="true" aria-labelledby="photo-lightbox-title" tabIndex={-1} onKeyDown={handleLightboxKeyDown}>
        <DialogHeader className="photo-lightbox-header" title={lightboxPhoto.name} eyebrow={<>{t("workspace.photos.viewer")}</>} headingId="photo-lightbox-title" actions={<><div className="photo-lightbox-tools">
            {lightboxMediaKind !== "video" ? <>
              <UiButton iconOnly variant="ghost" type="button" onClick={() => setZoom((current) => Math.max(1, current - 0.5))} disabled={zoom <= 1} data-tooltip={t("workspace.photos.zoomOut")} aria-label={t("workspace.photos.zoomOut")}><Minus aria-hidden="true" size={17} /></UiButton>
              <UiButton variant="ghost" type="button" onClick={() => setZoom(1)} data-tooltip={t("workspace.photos.resetZoom")} aria-label={t("workspace.photos.resetZoom")}><Maximize2 aria-hidden="true" size={17} /><span>{Math.round(zoom * 100)}%</span></UiButton>
              <UiButton iconOnly variant="ghost" type="button" onClick={() => setZoom((current) => Math.min(4, current + 0.5))} disabled={zoom >= 4} data-tooltip={t("workspace.photos.zoomIn")} aria-label={t("workspace.photos.zoomIn")}><Plus aria-hidden="true" size={17} /></UiButton>
            </> : null}
            <UiButton iconOnly variant="ghost" type="button" onClick={() => setLightboxId(null)} data-tooltip={t("common.actions.close")} aria-label={t("common.actions.close")}><X aria-hidden="true" size={18} /></UiButton>
          </div></>} />
        <div className="photo-lightbox-body">
          <UiButton iconOnly variant="ghost" className="photo-lightbox-nav is-previous" type="button" onClick={() => showAdjacent(-1)} disabled={lightboxIndex <= 0} data-tooltip={t("workspace.photos.previous")} aria-label={t("workspace.photos.previous")}><ChevronLeft aria-hidden="true" size={24} /></UiButton>
          <div className="photo-lightbox-canvas">
            {lightboxMediaKind === "video" ? (
              <video
                className="photo-lightbox-video"
                src={`/api/photos/${encodeURIComponent(lightboxPhoto.id)}/video`}
                poster={`/api/photos/${encodeURIComponent(lightboxPhoto.id)}/preview`}
                controls
                playsInline
                preload="metadata"
              />
            ) : (
              <img src={`/api/photos/${encodeURIComponent(lightboxPhoto.id)}/preview`} alt={lightboxPhoto.name} style={{ width: `${zoom * 100}%` }} />
            )}
          </div>
          <UiButton iconOnly variant="ghost" className="photo-lightbox-nav is-next" type="button" onClick={() => showAdjacent(1)} disabled={lightboxIndex >= photos.length - 1} data-tooltip={t("workspace.photos.next")} aria-label={t("workspace.photos.next")}><ChevronRight aria-hidden="true" size={24} /></UiButton>
          <aside className="photo-lightbox-meta">
            <dl>
              <div><dt>{t("workspace.photos.takenAt")}</dt><dd>{formatPhotoDateTime(lightboxPhoto.metadata?.capturedAtLocal ?? lightboxPhoto.takenAt, locale)}</dd></div>
              <div><dt>{t("workspace.photos.dimensions")}</dt><dd>{lightboxPhoto.width && lightboxPhoto.height ? `${lightboxPhoto.width} × ${lightboxPhoto.height}` : t("common.states.unknown")}</dd></div>
              <div><dt>{t("workspace.photos.fileSize")}</dt><dd>{formatBytes(lightboxPhoto.sizeBytes, locale)}</dd></div>
              <div><dt>{t("workspace.photos.format")}</dt><dd>{lightboxPhoto.mimeType}</dd></div>
              <div><dt>{t("workspace.photos.path")}</dt><dd data-tooltip={lightboxPhoto.path}>{lightboxPhoto.path}</dd></div>
              {lightboxPhoto.metadata?.cameraModel ? <div><dt>{t("workspace.photos.camera")}</dt><dd>{lightboxPhoto.metadata.cameraModel}</dd></div> : null}
              {lightboxPhoto.metadata?.lensModel ? <div><dt>{t("workspace.photos.lens")}</dt><dd>{lightboxPhoto.metadata.lensModel}</dd></div> : null}
              {lightboxPhoto.metadata?.iso ? <div><dt>ISO</dt><dd>{lightboxPhoto.metadata.iso}</dd></div> : null}
              {lightboxPhoto.metadata?.aperture ? <div><dt>{t("workspace.photos.aperture")}</dt><dd>f/{lightboxPhoto.metadata.aperture}</dd></div> : null}
              {lightboxPhoto.metadata?.exposureTimeSeconds ? <div><dt>{t("workspace.photos.shutter")}</dt><dd>{formatExposure(lightboxPhoto.metadata.exposureTimeSeconds)}</dd></div> : null}
              {lightboxPhoto.metadata?.focalLengthMm ? <div><dt>{t("workspace.photos.focalLength")}</dt><dd>{lightboxPhoto.metadata.focalLengthMm} mm</dd></div> : null}
            </dl>
            <PhotoMetadataInspector key={lightboxPhoto.id} assetId={lightboxPhoto.id} onNotifyError={onNotifyError} />
            <a className="secondary-button" href={`/api/photos/${encodeURIComponent(lightboxPhoto.id)}/original?download=1`} download={lightboxPhoto.name}><Download aria-hidden="true" size={15} />{t("workspace.photos.downloadOriginal")}</a>
          </aside>
        </div>
      </div>
    </ModalPortal>
  );
}

function formatExposure(seconds: number): string {
  if (seconds >= 1) return `${seconds.toFixed(seconds % 1 ? 1 : 0)} s`;
  return `1/${Math.max(1, Math.round(1 / seconds))} s`;
}

function formatPhotoDateTime(value: string, locale: SupportedLocale): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date)
    : value;
}

function PhotoMetadataInspector({ assetId, onNotifyError }: {
  assetId: string;
  onNotifyError: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const [metadata, setMetadata] = useState<PhotoMetadataDetail | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [sensitiveRevealed, setSensitiveRevealed] = useState(false);
  const metadataRequestRef = useRef(0);

  useEffect(() => {
    void loadMetadata(false);
    return () => { metadataRequestRef.current++; };
  }, [assetId, onNotifyError]);

  async function loadMetadata(includeSensitive: boolean) {
    const requestId = ++metadataRequestRef.current;
    setMetadataLoading(true);
    if (!includeSensitive) {
      setMetadata(null);
      setSensitiveRevealed(false);
    }
    try {
      const detail = await getPhotoMetadata(assetId, includeSensitive);
      if (requestId !== metadataRequestRef.current) return;
      setMetadata(detail);
      setSensitiveRevealed(includeSensitive);
    } catch (error) {
      if (requestId === metadataRequestRef.current) onNotifyError(toErrorMessage(error));
    } finally {
      if (requestId === metadataRequestRef.current) setMetadataLoading(false);
    }
  }

  return (
    <section className="photo-metadata-inspector">
      <header><strong>{t("workspace.photos.metadata")}</strong>{metadataLoading ? <LoaderCircle className="is-spinning" aria-hidden="true" size={14} /> : null}</header>
      {metadata?.warnings.length ? <div className="photo-metadata-warnings">{metadata.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
      <MetadataGroups groups={metadata?.groups} />
      {metadata?.sensitiveOmitted && !sensitiveRevealed ? <UiButton variant="ghost" type="button" className="photo-reveal-sensitive" onClick={() => void loadMetadata(true)} disabled={metadataLoading}><SlidersHorizontal aria-hidden="true" size={14} />{t("workspace.photos.revealSensitive")}</UiButton> : null}
      <MetadataGroups groups={metadata?.sensitiveGroups} sensitive />
    </section>
  );
}

function MetadataGroups({ groups, sensitive = false }: {
  groups: PhotoMetadataDetail["groups"] | undefined;
  sensitive?: boolean;
}) {
  return Object.entries(groups ?? {}).map(([source, entries]) => (
    <details key={source} className={sensitive ? "is-sensitive" : undefined}>
      <summary>{source}<span>{Object.keys(entries).length}</span></summary>
      <dl>{Object.entries(entries).map(([key, values]) => <div key={key}><dt>{key}</dt><dd>{values.join(", ")}</dd></div>)}</dl>
    </details>
  ));
}
