/**
 * [INPUT]: 当前工作区文件上下文、队列刷新回调和操作提示回调。
 * [OUTPUT]: 重命名、删除、传输、批处理、解压与建目录操作。
 * [POS]: 工作区文件操作领域运行时边界，集中处理权限请求后的 API 编排。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useRef } from "react";
import {
  applyFileMutation,
  cancelFileBatch,
  createFileBatch,
  extractFile,
  type FileEntry,
  type FileMeta,
  type FileOperation,
  type StoragePool
} from "../api.js";
import type { AppStatus } from "../config/status.js";
import { workspaceParentPath } from "./chat-paths.js";
import { toErrorMessage } from "./format.js";
import { joinNasPath } from "./uploads.js";

type FileBatchOperation = "move" | "trash";
type FileTransferOperation = "move" | "copy";

export interface WorkspaceFileOperationsOptions {
  selectedStoragePoolId: string;
  selectedStoragePool: StoragePool | undefined;
  currentPath: string;
  selectedFilePath: string | null;
  selectedStoragePoolIdRef: { current: string };
  refreshCurrentFileListing: () => Promise<boolean>;
  refreshWorkQueues: () => Promise<void>;
  setOperations: (updater: (current: FileOperation[]) => FileOperation[]) => void;
  setSelectedFilePath: (path: string | null) => void;
  onStatus: (status: AppStatus) => void;
  onError: (message: string | null) => void;
  onSuccess: (message: string | null) => void;
  translate: (key: string) => string;
}

export interface WorkspaceFileOperationsState {
  requestFileRename: (entry: FileEntry, targetName: string) => Promise<void>;
  requestFileTrash: (entry: FileEntry) => Promise<void>;
  requestFileTransfer: (entry: FileEntry, operation: FileTransferOperation, targetPath: string) => Promise<void>;
  requestFileBatch: (entries: FileEntry[], operation: FileBatchOperation, targetDirectory?: string) => Promise<void>;
  cancelFileBatch: (batchId: string) => Promise<void>;
  requestFileExtract: (meta: FileMeta) => Promise<void>;
  requestFolderCreateAt: (input: { storagePoolId: string; parentPath: string; name: string }) => Promise<void>;
  requestFolderCreate: (folderName: string) => Promise<void>;
}

export function useWorkspaceFileOperations({
  selectedStoragePoolId,
  selectedStoragePool,
  currentPath,
  selectedFilePath,
  selectedStoragePoolIdRef,
  refreshCurrentFileListing,
  refreshWorkQueues,
  setOperations,
  setSelectedFilePath,
  onStatus,
  onError,
  onSuccess,
  translate
}: WorkspaceFileOperationsOptions): WorkspaceFileOperationsState {
  const contextRef = useRef({
    selectedStoragePoolId,
    selectedStoragePool,
    currentPath,
    selectedFilePath,
    selectedStoragePoolIdRef,
    refreshCurrentFileListing,
    refreshWorkQueues,
    setOperations,
    setSelectedFilePath,
    onStatus,
    onError,
    onSuccess,
    translate
  });

  contextRef.current = {
    selectedStoragePoolId,
    selectedStoragePool,
    currentPath,
    selectedFilePath,
    selectedStoragePoolIdRef,
    refreshCurrentFileListing,
    refreshWorkQueues,
    setOperations,
    setSelectedFilePath,
    onStatus,
    onError,
    onSuccess,
    translate
  };

  const addOperation = useCallback((operation: FileOperation) => {
    contextRef.current.setOperations((current) => [
      operation,
      ...current.filter((item) => item.id !== operation.id)
    ].slice(0, 100));
  }, []);

  const refreshAfterMutation = useCallback(() => {
    const { refreshCurrentFileListing: refreshListing, refreshWorkQueues: refreshQueues, onError: reportError } = contextRef.current;
    void Promise.all([refreshQueues(), refreshListing()]).catch((error: unknown) => {
      reportError(toErrorMessage(error));
    });
  }, []);

  const requestFileRename = useCallback(async (entry: FileEntry, targetName: string) => {
    const context = contextRef.current;
    if (!context.selectedStoragePoolId) {
      throw new Error(context.translate("workspace.actions.noSession"));
    }
    const requestStoragePoolId = context.selectedStoragePoolId;
    context.onStatus("applying");
    context.onError(null);
    try {
      const result = await applyFileMutation({
        storagePoolId: requestStoragePoolId,
        operation: "rename",
        sourcePath: entry.path,
        targetName
      });
      if (context.selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      if (context.selectedFilePath && result.operation.sourcePath && result.operation.targetPath) {
        const nextSelectedPath = renamedPath(
          context.selectedFilePath,
          result.operation.sourcePath,
          result.operation.targetPath
        );
        if (nextSelectedPath) context.setSelectedFilePath(nextSelectedPath);
      }
      addOperation(result.operation);
      context.onSuccess(context.translate("notifications.operationSucceeded"));
      context.onStatus("ready");
      refreshAfterMutation();
    } catch (error: unknown) {
      context.onStatus("error");
      context.onError(toErrorMessage(error));
      throw error;
    }
  }, [addOperation, refreshAfterMutation]);

  const requestFileBatch = useCallback(async (
    batchEntries: FileEntry[],
    operation: FileBatchOperation,
    targetDirectory?: string
  ) => {
    const context = contextRef.current;
    if (!context.selectedStoragePoolId) {
      throw new Error(context.translate("workspace.actions.noSession"));
    }
    context.onStatus("queued");
    context.onError(null);
    try {
      await createFileBatch({
        storagePoolId: context.selectedStoragePoolId,
        operation,
        sourcePaths: batchEntries.map((entry) => entry.path),
        ...(targetDirectory ? { targetDirectory } : {})
      });
      await context.refreshWorkQueues();
      context.onSuccess(context.translate("workspace.batch.queued"));
      context.onStatus("ready");
    } catch (error: unknown) {
      context.onStatus("error");
      context.onError(toErrorMessage(error));
      throw error;
    }
  }, []);

  const requestFileTrash = useCallback(async (entry: FileEntry) => {
    await requestFileBatch([entry], "trash");
  }, [requestFileBatch]);

  const requestFileTransfer = useCallback(async (
    entry: FileEntry,
    operation: FileTransferOperation,
    targetPath: string
  ) => {
    const context = contextRef.current;
    if (!context.selectedStoragePoolId || !context.selectedStoragePool) {
      throw new Error(context.translate("workspace.actions.noSession"));
    }
    if (operation === "move") {
      await requestFileBatch(
        [entry],
        "move",
        workspaceParentPath(joinNasPath(context.selectedStoragePool.path, targetPath))
      );
      return;
    }

    const requestStoragePoolId = context.selectedStoragePool.id;
    context.onStatus("applying");
    context.onError(null);
    try {
      const result = await applyFileMutation({
        storagePoolId: requestStoragePoolId,
        operation: "copy",
        sourcePath: entry.path,
        targetPath: joinNasPath(context.selectedStoragePool.path, targetPath)
      });
      if (context.selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      addOperation(result.operation);
      context.onSuccess(context.translate("notifications.operationSucceeded"));
      context.onStatus("ready");
      refreshAfterMutation();
    } catch (error: unknown) {
      context.onStatus("error");
      context.onError(toErrorMessage(error));
      throw error;
    }
  }, [addOperation, refreshAfterMutation, requestFileBatch]);

  const cancelFileBatchRequest = useCallback(async (batchId: string) => {
    try {
      await cancelFileBatch(batchId);
      await contextRef.current.refreshWorkQueues();
    } catch (error: unknown) {
      contextRef.current.onError(toErrorMessage(error));
    }
  }, []);

  const requestFileExtract = useCallback(async (meta: FileMeta) => {
    const context = contextRef.current;
    if (!context.selectedStoragePoolId) {
      throw new Error(context.translate("workspace.actions.noSession"));
    }
    const requestStoragePoolId = context.selectedStoragePoolId;
    context.onStatus("applying");
    context.onError(null);
    try {
      const result = await extractFile({
        storagePoolId: requestStoragePoolId,
        path: meta.path
      });
      if (context.selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      addOperation(result.operation);
      await context.refreshCurrentFileListing();
      context.onStatus("ready");
    } catch (error: unknown) {
      if (context.selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      context.onStatus("error");
      context.onError(toErrorMessage(error));
      throw error;
    }
  }, [addOperation]);

  const requestFolderCreateAt = useCallback(async (input: {
    storagePoolId: string;
    parentPath: string;
    name: string;
  }) => {
    const context = contextRef.current;
    context.onStatus("applying");
    context.onError(null);
    try {
      const result = await applyFileMutation({
        storagePoolId: input.storagePoolId,
        operation: "mkdir",
        targetPath: joinNasPath(input.parentPath, input.name)
      });
      const refreshes: Promise<unknown>[] = [context.refreshWorkQueues()];
      if (context.selectedStoragePoolIdRef.current === input.storagePoolId) {
        addOperation(result.operation);
        refreshes.push(context.refreshCurrentFileListing());
      }
      context.onSuccess(context.translate("notifications.operationSucceeded"));
      context.onStatus("ready");
      void Promise.all(refreshes).catch((error: unknown) => {
        context.onError(toErrorMessage(error));
      });
    } catch (error: unknown) {
      context.onStatus("error");
      context.onError(toErrorMessage(error));
      throw error;
    }
  }, [addOperation]);

  const requestFolderCreate = useCallback(async (folderName: string) => {
    const context = contextRef.current;
    if (!context.selectedStoragePoolId || !context.selectedStoragePool) {
      throw new Error(context.translate("workspace.actions.noSession"));
    }
    await requestFolderCreateAt({
      storagePoolId: context.selectedStoragePool.id,
      parentPath: context.currentPath,
      name: folderName
    });
  }, [requestFolderCreateAt]);

  return {
    requestFileRename,
    requestFileTrash,
    requestFileTransfer,
    requestFileBatch,
    cancelFileBatch: cancelFileBatchRequest,
    requestFileExtract,
    requestFolderCreateAt,
    requestFolderCreate
  };
}

export function renamedPath(candidatePath: string, sourcePath: string, targetPath: string): string | null {
  if (candidatePath === sourcePath) return targetPath;
  if (candidatePath.startsWith(`${sourcePath}/`)) {
    return `${targetPath}${candidatePath.slice(sourcePath.length)}`;
  }
  return null;
}
