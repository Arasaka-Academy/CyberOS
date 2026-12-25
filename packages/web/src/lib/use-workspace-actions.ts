/**
 * [INPUT]: 工作区状态、操作记录与刷新回调、文件操作 API 和通知回调。
 * [OUTPUT]: 审批、回滚与编辑器保存后的工作区动作。
 * [POS]: 工作区跨组件动作边界，保持 WorkspacePane 与 FileEditorModal 契约稳定。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback } from "react";
import {
  decideCapabilityApproval,
  rollbackOperation,
  type CapabilityApproval,
  type FileEntry,
  type FileMeta,
  type FileOperation,
  type SaveEditableTextResult
} from "../api.js";
import type { AppStatus } from "../config/status.js";
import { toErrorMessage } from "./format.js";

export interface WorkspaceActionsOptions {
  selectedStoragePoolIdRef: { current: string };
  selectedFilePath: string | null;
  setPreviewMeta: (meta: FileMeta | null) => void;
  setTextPreview: (preview: SaveEditableTextResult["textPreview"] | null) => void;
  setEntries: (entries: FileEntry[] | ((current: FileEntry[]) => FileEntry[])) => void;
  onOperation: (operation: FileOperation) => void;
  refreshCurrentFileListing: () => Promise<boolean>;
  refreshFiles: () => Promise<void>;
  refreshWorkQueues: () => Promise<void>;
  reloadSessions: () => Promise<boolean>;
  setStatus: (status: AppStatus) => void;
  setError: (message: string | null) => void;
  setSuccessNotice: (message: string | null) => void;
  setWarningNotice: (message: string | null) => void;
  translate: (key: string) => string;
}

export function editorSaveBelongsToStoragePool(
  result: SaveEditableTextResult,
  selectedStoragePoolId: string
): boolean {
  const operationStoragePoolId = result.operation.metadata.storagePoolId;
  return !operationStoragePoolId || operationStoragePoolId === selectedStoragePoolId;
}

export function updateEntriesAfterEditorSave(
  entries: FileEntry[],
  meta: FileMeta
): FileEntry[] {
  return entries.map((entry) => entry.path === meta.path
    ? { ...entry, sizeBytes: meta.sizeBytes, modifiedAt: meta.modifiedAt }
    : entry);
}

export function useWorkspaceActions({
  selectedStoragePoolIdRef,
  selectedFilePath,
  setPreviewMeta,
  setTextPreview,
  setEntries,
  onOperation,
  refreshCurrentFileListing,
  refreshFiles,
  refreshWorkQueues,
  reloadSessions,
  setStatus,
  setError,
  setSuccessNotice,
  setWarningNotice,
  translate
}: WorkspaceActionsOptions) {
  const handleCapabilityDecision = useCallback(async (
    approval: CapabilityApproval,
    decision: "approved" | "rejected",
    options: { confirmed?: boolean; secretInput?: Record<string, string> } = {}
  ) => {
    setStatus(decision === "approved" ? "applying" : "rejecting");
    try {
      await decideCapabilityApproval(approval, decision, options);
      await Promise.all([refreshWorkQueues(), refreshFiles(), reloadSessions()]);
      if (decision === "approved") {
        setSuccessNotice(translate("notifications.operationSucceeded"));
      } else {
        setWarningNotice(translate("notifications.operationRejected"));
      }
      setStatus("ready");
    } catch (error: unknown) {
      setError(toErrorMessage(error));
      await Promise.all([refreshWorkQueues(), reloadSessions()]);
      setStatus("error");
    }
  }, [refreshFiles, refreshWorkQueues, reloadSessions, setError, setStatus, setSuccessNotice, setWarningNotice, translate]);

  const handleRollback = useCallback(async (operation: FileOperation) => {
    setStatus(operation.operation === "trash" ? "restoring" : "rolling-back");
    await rollbackOperation(operation.id);
    await Promise.all([refreshWorkQueues(), refreshFiles()]);
    setStatus("ready");
  }, [refreshFiles, refreshWorkQueues, setStatus]);

  const handleEditorSaved = useCallback((result: SaveEditableTextResult) => {
    if (!editorSaveBelongsToStoragePool(result, selectedStoragePoolIdRef.current)) return;
    if (result.meta.path === selectedFilePath) {
      setPreviewMeta(result.meta);
      setTextPreview(result.textPreview);
    }
    setEntries((current) => updateEntriesAfterEditorSave(current, result.meta));
    onOperation(result.operation);
    void refreshCurrentFileListing().catch((error: unknown) => {
      setError(toErrorMessage(error));
    });
  }, [refreshCurrentFileListing, selectedFilePath, selectedStoragePoolIdRef, setEntries, setError, onOperation, setPreviewMeta, setTextPreview]);

  return {
    handleCapabilityDecision,
    handleRollback,
    handleEditorSaved
  };
}
