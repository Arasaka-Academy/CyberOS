/**
 * [INPUT]: 依赖照片查询接口、应用级上传队列与共享交互组件。
 * [OUTPUT]: 提供照片时间轴、地图、筛选、预览与媒体操作。
 * [POS]: Workspace 照片入口；上传状态由应用级 Provider 保留。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogHeader, EmptyState } from "@cyberos/ui";
import { PHOTOS_UPLOAD_EXTENSIONS } from "@cyberos/shared/photos-config";
import { ImageOff, Images, LoaderCircle, RefreshCw, ScanLine, SlidersHorizontal, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toErrorMessage } from "../../lib/format.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { PhotoLightbox, usePhotoPreview } from "../photos/PhotoLightbox.js";
import { PhotoQueryToolbar } from "../photos/PhotoQueryToolbar.js";
import { PhotoTimeline } from "../photos/PhotoTimeline.js";
import { usePhotoActions, usePhotoBusyState, usePhotoSelection } from "../photos/usePhotoActions.js";
import { usePhotoLibrary } from "../photos/usePhotoLibrary.js";
import { useModalDialog } from "./useModalDialog.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { PhotoQuerySkeleton, PhotoTimelineSkeleton } from "./PanelLoadingSkeletons.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "./PanelHeader.js";
import {
  StorageFilePickerDialog,
  type StorageFilePickerPool
} from "./StorageFilePickerDialog.js";
import { PhotoMapView } from "./PhotoMapView.js";
import { photoFilterMenuIsActive } from "./PhotoSearchFilterMenu.js";

export const PHOTO_ACCEPT = PHOTOS_UPLOAD_EXTENSIONS.join(",");

export {
  groupPhotosByDate, isPhotoBusy, mergePhotos, photoAspectRatio, photoLibraryLoadMode, photoMediaKindForAsset,
  photoRuntimeAlert, readyPhotoQueryFilters, retryCountdown, shouldAutoLoadPhotos, shouldRefreshPhotoSnapshot
} from "../photos/photo-library.js";

export function PhotoLibraryPanel({
  pools,
  locale,
  onRequestCreateFolder,
  onWorkQueuesChanged,
  onNotifyError,
  onNotifySuccess,
  onNotifyWarning,
  onOpenSettings,
  configurationUpdatedAt
}: {
  pools: StorageFilePickerPool[];
  locale: SupportedLocale;
  onRequestCreateFolder?: (input: {
    storagePoolId: string;
    parentPath: string;
    name: string;
  }) => Promise<void>;
  onWorkQueuesChanged: () => void | Promise<void>;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
  onNotifyWarning: (message: string | null) => void;
  onOpenSettings: () => void;
  configurationUpdatedAt: string | null;
}) {
  const { t } = useTranslation();
  const preview = usePhotoPreview();
  const selection = usePhotoSelection();
  const operations = usePhotoBusyState();
  const { busyAction } = operations;
  const library = usePhotoLibrary({
    configurationUpdatedAt, onNotifyError, selectedCount: selection.selectedIds.size,
    clearSelection: selection.clearSelection, lightboxOpen: preview.lightboxId !== null, busy: Boolean(busyAction)
  });
  const {
    settings, photos, view, loading, status, statusBusy, loadMode, loadError, libraryRef,
    libraryContentRef, loadLibrary, queryFilters, updateFilter, resolveMapAsset
  } = library;
  const actions = usePhotoActions({
    library, selection, operations, onNotifyError, onNotifySuccess, onNotifyWarning, onWorkQueuesChanged
  });
  const {
    uploadInputRef, handleUploadChange, startScan, dragHandlers, dropActive, selected,
    picker, setPicker, deleteOpen, setDeleteOpen, applyBatch
  } = actions;
  const deleteDialogRef = useModalDialog<HTMLDivElement>(() => setDeleteOpen(false), Boolean(busyAction), deleteOpen);
  const configuredPool = pools.find((pool) => pool.id === settings?.storagePoolId) ?? null;
  const hasQueryFilters = Boolean(queryFilters.text?.trim()) || photoFilterMenuIsActive(queryFilters);
  const movePools = configuredPool ? [configuredPool] : [];

  async function openMapAsset(assetId: string) {
    try {
      const asset = await resolveMapAsset(assetId);
      preview.openLightbox(asset, document.activeElement instanceof HTMLElement ? document.activeElement : document.body);
    } catch (error) {
      onNotifyError(toErrorMessage(error));
    }
  }

  return (
    <section
      ref={libraryRef}
      className={`photo-library${dropActive ? " is-drop-active" : ""}`}
      aria-label={t("workspace.photos.title")}
      aria-busy={loading || undefined}
      {...dragHandlers}
    >
      <input
        ref={uploadInputRef}
        className="workspace-upload-input"
        type="file"
        accept={PHOTO_ACCEPT}
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleUploadChange}
      />

      <PanelHeader
        className="photo-library-header"
        icon={<Images aria-hidden="true" size={20} />}
        title={t("workspace.photos.title")}
        subtitle={t("workspace.photos.description")}
        actions={<PanelHeaderActions label={t("workspace.photos.actions")} className="photo-library-actions">
          <PanelHeaderAction
            label={t("workspace.photos.scanNow")}
            type="button"
            onClick={() => void startScan()}
            disabled={!settings || Boolean(busyAction) || statusBusy}
          >
            <ScanLine aria-hidden="true" size={17} />
          </PanelHeaderAction>
          <PanelHeaderAction
            label={t("workspace.photos.upload")}
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={!settings || Boolean(busyAction) || status?.state === "offline"}
            aria-busy={busyAction === "upload" || undefined}
          >
            {busyAction === "upload" ? <LoaderCircle className="is-spinning" aria-hidden="true" size={16} /> : <Upload aria-hidden="true" size={17} />}
          </PanelHeaderAction>
          <PanelHeaderAction label={t("common.actions.refresh")} type="button" onClick={() => void loadLibrary()} disabled={loading}>
            <RefreshCw className={loading ? "is-spinning" : undefined} aria-hidden="true" size={17} />
          </PanelHeaderAction>
        </PanelHeaderActions>}
      />

      {loadMode === "loading" ? <span className="visually-hidden" role="status">{t("common.states.loading")}</span> : null}

      {loadMode === "loading" ? (
        <PhotoQuerySkeleton />
      ) : settings ? (
        <PhotoQueryToolbar library={library} selection={selection} actions={actions} busy={Boolean(busyAction)} />
      ) : null}

      <div ref={libraryContentRef} className="photo-library-content">
        {dropActive ? (
          <div className="workspace-drop-overlay" role="presentation" aria-hidden="true">
            <div className="workspace-drop-panel">
              <Images aria-hidden="true" size={22} />
              <strong>{t("workspace.photos.dropTitle")}</strong>
              <p>{t("workspace.photos.dropBody")}</p>
            </div>
          </div>
        ) : null}

        {loadMode === "loading" ? (
          <PhotoTimelineSkeleton />
        ) : loadMode === "error" ? (
          <EmptyState className="workspace-empty-state" role="alert" icon={<ImageOff aria-hidden="true" size={28} />} title={t("workspace.photos.loadFailed")} description={loadError} actions={<><UiButton variant="secondary" className="secondary-button" type="button" onClick={() => void loadLibrary()}>{t("common.actions.refresh")}</UiButton></>}></EmptyState>
        ) : !settings ? (
          <PhotoLibraryEmptyState onConfigure={onOpenSettings} />
        ) : view === "map" ? (
          <PhotoMapView
            filters={queryFilters}
            onOpenAsset={openMapAsset}
            onSearchBounds={(nextBounds) => updateFilter("location", nextBounds)}
            onError={(message) => onNotifyError(message)}
          />
        ) : photos.length === 0 ? (
          <EmptyState className="workspace-empty-state photo-library-empty" role="status" title={hasQueryFilters ? t("workspace.photos.noResultsTitle") : statusBusy ? t("workspace.photos.scanningTitle") : t("workspace.photos.emptyTitle")} description={hasQueryFilters ? t("workspace.photos.noResultsBody") : statusBusy ? t("workspace.photos.scanningBody", { count: status?.scanned ?? 0 }) : t("workspace.photos.emptyBody")}>
            {statusBusy && !hasQueryFilters ? <LoaderCircle className="is-spinning" aria-hidden="true" size={30} /> : <ImageOff aria-hidden="true" size={30} />}

          </EmptyState>
        ) : (
          <PhotoTimeline
            photos={photos} locale={locale} libraryContentRef={libraryContentRef} pagination={library.pagination}
            openLightbox={preview.openLightbox} selectedIds={selection.selectedIds} toggleSelection={selection.toggleSelection}
          />
        )}
      </div>

      {picker === "move" && settings ? (
        <StorageFilePickerDialog
          pools={movePools}
          initialPoolId={settings.storagePoolId}
          initialPath={settings.path}
          boundaryPath={settings.path}
          locale={locale}
          mode="directory"
          directoryPurpose="photoMove"
          onCancel={() => setPicker(null)}
          onSelect={(selection) => void applyBatch("move", selection.path)}
          {...(onRequestCreateFolder ? { onRequestCreateFolder } : {})}
        />
      ) : null}

      {deleteOpen ? (
        <ModalPortal className="file-action-backdrop" role="presentation">
          <div
            ref={deleteDialogRef}
            className="file-action-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="photo-delete-title"
            tabIndex={-1}
          >
            <DialogHeader title={t("workspace.photos.deleteTitle", { count: selected.length })} eyebrow={<>{t("workspace.photos.deleteSelected")}</>} headingId="photo-delete-title" />
            <p>{t("workspace.photos.deleteBody")}</p>
            <div className="file-action-actions"><UiButton variant="ghost" type="button" onClick={() => setDeleteOpen(false)} disabled={Boolean(busyAction)}>{t("common.actions.cancel")}</UiButton><UiButton variant="danger" className="danger-button" type="button" onClick={() => void applyBatch("trash")} disabled={Boolean(busyAction)} aria-busy={busyAction === "trash" || undefined}>{t("workspace.photos.requestDelete")}</UiButton></div>
          </div>
        </ModalPortal>
      ) : null}

      <PhotoLightbox
        preview={preview} photos={photos} initialLoadComplete={library.initialLoadComplete}
        locale={locale} onNotifyError={onNotifyError}
      />
    </section>
  );
}

export function PhotoLibraryEmptyState({ onConfigure }: { onConfigure: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState className="workspace-empty-state photo-library-empty" role="status" icon={<Images aria-hidden="true" size={34} />} title={t("workspace.photos.unconfiguredTitle")} description={t("workspace.photos.unconfiguredBody")} actions={<><UiButton variant="primary" className="primary-button" type="button" onClick={onConfigure}>
        <SlidersHorizontal aria-hidden="true" size={15} />
        <span>{t("workspace.photos.configure")}</span>
      </UiButton></>} />
  );
}
