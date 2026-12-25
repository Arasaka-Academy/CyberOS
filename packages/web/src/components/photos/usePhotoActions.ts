import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { PHOTOS_XMP_EXTENSION, photoExtension, photoMediaKind } from "@cyberos/shared/photos-config";
import { applyPhotoOperation, createPhotoExport, requestPhotoScan } from "../../api.js";
import { toErrorMessage } from "../../lib/format.js";
import { useMobileBack } from "../../mobile/MobileNavigation.js";
import { usePhotoUploads } from "../workspace/PhotoUploads.js";
import { isPhotoBusy, retainVisibleSelection } from "./photo-library.js";
import type { usePhotoLibrary } from "./usePhotoLibrary.js";

export function usePhotoSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  useMobileBack(() => { if (!selectedIds.size) return false; setSelectedIds(new Set()); return true; }, 20);
  function toggleSelection(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return { selectedIds, setSelectedIds, toggleSelection, clearSelection: () => setSelectedIds(new Set()) };
}

export function usePhotoBusyState() {
  const photoUploads = usePhotoUploads();
  const [localBusyAction, setBusyAction] = useState<string | null>(null);
  const busyAction = photoUploads.active ? "upload" : localBusyAction;
  return { photoUploads, busyAction, setBusyAction };
}

export function usePhotoActions({
  library: { settings, photos, refreshStatus, refreshTimeline, loadLibrary },
  selection: { selectedIds, setSelectedIds },
  operations: { photoUploads, busyAction, setBusyAction },
  onNotifyError, onNotifySuccess, onNotifyWarning, onWorkQueuesChanged
}: {
  library: ReturnType<typeof usePhotoLibrary>;
  selection: ReturnType<typeof usePhotoSelection>;
  operations: ReturnType<typeof usePhotoBusyState>;
  onWorkQueuesChanged: () => void | Promise<void>;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
  onNotifyWarning: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const [picker, setPicker] = useState<"move" | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const selected = photos.filter((photo) => selectedIds.has(photo.id));

  useEffect(() => {
    setSelectedIds((current) => retainVisibleSelection(current, photos));
  }, [photos, setSelectedIds]);

  async function startScan() {
    if (!settings || busyAction) return;
    setBusyAction("scan");
    try {
      await requestPhotoScan();
      await refreshStatus();
      onNotifySuccess(t("workspace.photos.scanQueued"));
    } catch (error) {
      onNotifyError(toErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }

  async function uploadFiles(files: File[]) {
    if (!settings || !files.length || busyAction) return;
    const supported = files
      .filter((file) => photoMediaKind(file.name) !== null || photoExtension(file.name) === PHOTOS_XMP_EXTENSION);
    if (!supported.length) {
      onNotifyWarning(t("workspace.photos.unsupportedUpload"));
      return;
    }
    setBusyAction("upload");
    try {
      const uploaded = await photoUploads.upload(supported, settings.path);
      const completed = uploaded.filter((item) => item.status === "completed").length;
      const failures = uploaded.filter((item) => item.status === "failed").map((item) => `${item.name}: ${item.error}`);
      if (completed) onNotifySuccess(t("workspace.photos.uploaded", { count: completed }));
      if (failures.length) onNotifyWarning(failures.slice(0, 3).join("\n"));
      const status = await refreshStatus();
      if (!isPhotoBusy(status.state)) await refreshTimeline();
    } catch (error) {
      onNotifyError(toErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }

  function handleUploadChange(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    void uploadFiles(files);
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    if (!settings) return;
    dragDepthRef.current += 1;
    setDropActive(true);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = settings ? "copy" : "none";
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDropActive(false);
    if (!settings) return;
    void uploadFiles([...event.dataTransfer.files]);
  }

  function selectAllLoaded() {
    setSelectedIds(selectedIds.size === photos.length ? new Set() : new Set(photos.map((photo) => photo.id)));
  }

  async function downloadSelection() {
    if (!selected.length || busyAction) return;
    setBusyAction("download");
    try {
      const result = await createPhotoExport(selected.map((photo) => photo.id));
      const anchor = document.createElement("a");
      anchor.href = result.url;
      anchor.download = selected.length === 1 ? selected[0]!.name : "cyberos-photos.zip";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    } catch (error) {
      onNotifyError(toErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }

  async function applyBatch(operation: "move" | "trash", targetDirectory?: string) {
    if (!selected.length || busyAction) return;
    setBusyAction(operation);
    try {
      await applyPhotoOperation({
        assetIds: selected.map((photo) => photo.id),
        operation,
        ...(targetDirectory ? { targetDirectory } : {})
      });
      setPicker(null);
      setDeleteOpen(false);
      setSelectedIds(new Set());
      await loadLibrary();
      await onWorkQueuesChanged();
      onNotifySuccess(t("notifications.operationSucceeded"));
    } catch (error) {
      onNotifyError(toErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }

  return {
    picker, setPicker, deleteOpen, setDeleteOpen, selected, selectAllLoaded, applyBatch, downloadSelection,
    startScan, uploadInputRef, handleUploadChange, dropActive,
    dragHandlers: { onDragEnter: handleDragEnter, onDragOver: handleDragOver, onDragLeave: handleDragLeave, onDrop: handleDrop }
  };
}

function hasFileDrag(event: DragEvent<HTMLElement>): boolean {
  return [...event.dataTransfer.types].includes("Files");
}
