/**
 * [INPUT]: 当前存储池与目录，以及上传后刷新工作区所需的回调。
 * [OUTPUT]: 上传批次状态、进度更新和批次取消操作。
 * [POS]: 工作区上传领域运行时边界，隐藏顺序上传与取消控制器细节。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  uploadFile,
  type FileOperation
} from "../api.js";
import { toErrorMessage } from "./format.js";
import {
  createUploadBatch,
  pruneUploadBatchHistory,
  updateUploadBatch,
  updateUploadBatchItem,
  type UploadBatchState,
  type UploadSource
} from "./uploads.js";

const DEFAULT_MAX_UPLOAD_BATCHES = 8;

export interface UseWorkspaceUploadsOptions {
  selectedStoragePoolId: string;
  currentPath: string;
  storagePoolAvailable: boolean;
  isSearchActive: () => boolean;
  translate: (key: string) => string;
  onOperation: (operation: FileOperation) => void;
  onRefreshCurrentFileListing: () => Promise<void>;
  onRefreshWorkQueues: () => Promise<void>;
  onError: (message: string) => void;
  onRefreshError: () => void;
  maxUploadBatches?: number;
}

export interface WorkspaceUploadsState {
  uploadBatches: UploadBatchState[];
  visibleUploadBatches: UploadBatchState[];
  onUploadSources: (sources: UploadSource[]) => Promise<void>;
  onCancelUploadBatch: (batchId: string) => void;
}

export function useWorkspaceUploads({
  selectedStoragePoolId,
  currentPath,
  storagePoolAvailable,
  isSearchActive,
  translate,
  onOperation,
  onRefreshCurrentFileListing,
  onRefreshWorkQueues,
  onError,
  onRefreshError,
  maxUploadBatches = DEFAULT_MAX_UPLOAD_BATCHES
}: UseWorkspaceUploadsOptions): WorkspaceUploadsState {
  const [uploadBatches, setUploadBatches] = useState<UploadBatchState[]>([]);
  const uploadBatchSequenceRef = useRef(0);
  const uploadAbortControllersRef = useRef(new Map<string, Set<AbortController>>());
  const cancelledUploadBatchesRef = useRef(new Set<string>());
  const selectedStoragePoolIdRef = useRef(selectedStoragePoolId);
  const currentPathRef = useRef(currentPath);
  const storagePoolAvailableRef = useRef(storagePoolAvailable);
  const isSearchActiveRef = useRef(isSearchActive);
  const translateRef = useRef(translate);
  const onOperationRef = useRef(onOperation);
  const onRefreshCurrentFileListingRef = useRef(onRefreshCurrentFileListing);
  const onRefreshWorkQueuesRef = useRef(onRefreshWorkQueues);
  const onErrorRef = useRef(onError);
  const onRefreshErrorRef = useRef(onRefreshError);

  selectedStoragePoolIdRef.current = selectedStoragePoolId;
  currentPathRef.current = currentPath;
  storagePoolAvailableRef.current = storagePoolAvailable;
  isSearchActiveRef.current = isSearchActive;
  translateRef.current = translate;
  onOperationRef.current = onOperation;
  onRefreshCurrentFileListingRef.current = onRefreshCurrentFileListing;
  onRefreshWorkQueuesRef.current = onRefreshWorkQueues;
  onErrorRef.current = onError;
  onRefreshErrorRef.current = onRefreshError;

  useEffect(() => () => {
    uploadAbortControllersRef.current.forEach((controllers) => {
      controllers.forEach((controller) => controller.abort());
    });
    uploadAbortControllersRef.current.clear();
    cancelledUploadBatchesRef.current.clear();
  }, []);

  const nextUploadBatchId = useCallback(() => {
    uploadBatchSequenceRef.current += 1;
    return `upload-${Date.now().toString(36)}-${uploadBatchSequenceRef.current}`;
  }, []);

  const setUploadBatch = useCallback((batchId: string, updater: (batch: UploadBatchState) => UploadBatchState) => {
    setUploadBatches((current) => updateUploadBatch(current, batchId, updater));
  }, []);

  const getNextQueuedUploadItemId = useCallback((batch: UploadBatchState, currentItemId: string): string | null => {
    return batch.items.find((item) => item.id !== currentItemId && item.status === "queued")?.id ?? null;
  }, []);

  const markUploadBatchCancelled = useCallback((batchId: string) => {
    setUploadBatch(batchId, (batch) => ({
      ...batch,
      status: "cancelled",
      currentItemId: null,
      error: translateRef.current("workspace.uploadCancelled"),
      items: batch.items.map((item) => item.status === "completed"
        ? item
        : {
            ...item,
            status: "cancelled",
            error: item.error ?? translateRef.current("workspace.uploadCancelled")
          })
    }));
  }, [setUploadBatch]);

  const onUploadSources = useCallback(async (sources: UploadSource[]) => {
    const storagePoolId = selectedStoragePoolIdRef.current;
    if (!storagePoolId || !sources.length || !storagePoolAvailableRef.current) {
      return;
    }

    const batchId = nextUploadBatchId();
    const uploadBatch = createUploadBatch({
      id: batchId,
      storagePoolId,
      currentPath: currentPathRef.current,
      sources
    });
    const batchControllers = new Set<AbortController>();
    uploadAbortControllersRef.current.set(batchId, batchControllers);
    setUploadBatches((current) => pruneUploadBatchHistory([uploadBatch, ...current], maxUploadBatches));

    let encounteredError: string | null = null;
    let cancelled = false;

    try {
      setUploadBatch(batchId, (batch) => ({
        ...batch,
        status: "uploading",
        currentItemId: batch.items[0]?.id ?? null
      }));

      for (const item of uploadBatch.items) {
        if (cancelledUploadBatchesRef.current.has(batchId)) {
          cancelled = true;
          break;
        }

        const controller = new AbortController();
        batchControllers.add(controller);
        setUploadBatch(batchId, (batch) => ({
          ...updateUploadBatchItem(batch, item.id, (currentItem) => ({
            ...currentItem,
            status: "uploading",
            uploadedBytes: 0,
            error: null
          })),
          status: "uploading",
          currentItemId: item.id,
          error: batch.error
        }));

        try {
          const result = await uploadFile({
            storagePoolId,
            path: item.targetPath,
            file: item.file,
            signal: controller.signal,
            onProgress: (progress) => {
              if (cancelledUploadBatchesRef.current.has(batchId)) return;
              setUploadBatch(batchId, (batch) => updateUploadBatchItem(batch, item.id, (currentItem) => ({
                ...currentItem,
                status: "uploading",
                uploadedBytes: progress.loadedBytes,
                error: null
              })));
            }
          });

          setUploadBatch(batchId, (batch) => {
            const nextBatch = updateUploadBatchItem(batch, item.id, (currentItem) => ({
              ...currentItem,
              status: "completed",
              uploadedBytes: currentItem.sizeBytes,
              error: null
            }));
            return {
              ...nextBatch,
              currentItemId: getNextQueuedUploadItemId(nextBatch, item.id)
            };
          });
          if (selectedStoragePoolIdRef.current === storagePoolId) {
            onOperationRef.current(result.operation);
          }
        } catch (error) {
          if (cancelledUploadBatchesRef.current.has(batchId) || (error instanceof DOMException && error.name === "AbortError")) {
            cancelled = true;
            markUploadBatchCancelled(batchId);
            break;
          }

          const errorMessage = toErrorMessage(error);
          encounteredError = encounteredError ?? errorMessage;
          setUploadBatch(batchId, (batch) => {
            const nextBatch = updateUploadBatchItem(batch, item.id, (currentItem) => ({
              ...currentItem,
              status: "failed",
              error: errorMessage
            }));
            return {
              ...nextBatch,
              currentItemId: getNextQueuedUploadItemId(nextBatch, item.id),
              error: batch.error ?? errorMessage
            };
          });
        } finally {
          batchControllers.delete(controller);
        }
      }

      if (cancelled) {
        markUploadBatchCancelled(batchId);
      } else if (encounteredError) {
        setUploadBatch(batchId, (batch) => ({
          ...batch,
          status: "failed",
          currentItemId: null,
          error: encounteredError
        }));
      } else {
        setUploadBatch(batchId, (batch) => ({
          ...batch,
          status: "completed",
          currentItemId: null,
          error: null
        }));
        if (
          selectedStoragePoolIdRef.current === storagePoolId
          && currentPathRef.current === uploadBatch.targetPath
          && !isSearchActiveRef.current()
        ) {
          await onRefreshCurrentFileListingRef.current().catch((error) => {
            onErrorRef.current(toErrorMessage(error));
            onRefreshErrorRef.current();
          });
        }
      }
      await onRefreshWorkQueuesRef.current();
    } finally {
      batchControllers.clear();
      uploadAbortControllersRef.current.delete(batchId);
      cancelledUploadBatchesRef.current.delete(batchId);
      setUploadBatches((current) => pruneUploadBatchHistory(current, maxUploadBatches));
    }
  }, [getNextQueuedUploadItemId, markUploadBatchCancelled, maxUploadBatches, nextUploadBatchId, setUploadBatch]);

  const onCancelUploadBatch = useCallback((batchId: string) => {
    const batch = uploadBatches.find((item) => item.id === batchId);
    if (!batch || (batch.status !== "queued" && batch.status !== "uploading")) return;
    cancelledUploadBatchesRef.current.add(batchId);
    uploadAbortControllersRef.current.get(batchId)?.forEach((controller) => controller.abort());
    markUploadBatchCancelled(batchId);
  }, [markUploadBatchCancelled, uploadBatches]);

  const visibleUploadBatches = useMemo(
    () => uploadBatches.filter((batch) => batch.storagePoolId === selectedStoragePoolId),
    [selectedStoragePoolId, uploadBatches]
  );

  return { uploadBatches, visibleUploadBatches, onUploadSources, onCancelUploadBatch };
}
