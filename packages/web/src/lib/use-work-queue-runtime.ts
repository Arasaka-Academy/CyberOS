/**
 * [INPUT]: 当前会话与存储池 ref、通知领域回调和文件列表刷新能力。
 * [OUTPUT]: 审批、文件批处理、文件操作、Docker/VM 操作队列、操作记录与刷新方法。
 * [POS]: 工作队列运行时边界，隔离过期通知快照，仅在同一批处理明确进入终态时联动刷新。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  getApprovals,
  getDockerOperations,
  getFileBatches,
  getNotifications,
  getOperations,
  getVmOperations,
  invalidateNotificationReads,
  notificationRevision,
  type AgentEvent,
  type CapabilityApproval,
  type DockerOperation,
  type FileBatch,
  type FileOperation,
  type NotificationListResult,
  type VmOperation
} from "../api.js";
import { createTrailingSingleFlight, type TrailingSingleFlight } from "./trailing-single-flight.js";
import { toErrorMessage } from "./format.js";

const WORK_QUEUE_NOTIFICATION_DEBOUNCE_MS = 1_000;

export interface WorkQueueRuntimeOptions {
  activeSessionIdRef: { current: string };
  selectedStoragePoolIdRef: { current: string };
  refreshCurrentFileListingRef: { current: () => Promise<boolean> };
  refreshNotifications: (showError?: boolean) => Promise<void>;
  applyNotificationList: (result: NotificationListResult) => void;
  onError: (message: string) => void;
}

export interface WorkQueueRuntimeState {
  capabilityApprovals: CapabilityApproval[];
  setCapabilityApprovals: Dispatch<SetStateAction<CapabilityApproval[]>>;
  operations: FileOperation[];
  recordOperation: (operation: FileOperation) => void;
  fileBatches: FileBatch[];
  dockerOperations: DockerOperation[];
  vmOperations: VmOperation[];
  operationsReady: boolean;
  refreshWorkQueues: () => Promise<void>;
  handleNotificationEvent: (event: AgentEvent) => void;
  clearPendingNotificationRefresh: () => void;
}

export function prependFileOperation(
  operations: FileOperation[],
  operation: FileOperation
): FileOperation[] {
  return [operation, ...operations.filter((item) => item.id !== operation.id)].slice(0, 100);
}

export function filterOperationsByStoragePool(
  operations: FileOperation[],
  storagePoolId: string
): FileOperation[] {
  if (!storagePoolId) return [];
  return operations.filter((operation) => operation.metadata.storagePoolId === storagePoolId);
}

function isActiveFileBatch(batch: FileBatch): boolean {
  return batch.status === "queued" || batch.status === "running";
}

export function activeFileBatchIds(batches: FileBatch[]): Set<string> {
  return new Set(batches.filter(isActiveFileBatch).map((batch) => batch.id));
}

export function reachedFileBatchTerminalState(previous: Set<string>, next: FileBatch[]): boolean {
  return next.some((batch) => previous.has(batch.id) && !isActiveFileBatch(batch));
}

export function queueScopeIsCurrent(
  sessionId: string | null,
  storagePoolId: string,
  activeSessionIdRef: { current: string },
  selectedStoragePoolIdRef: { current: string }
): boolean {
  return sessionId === (activeSessionIdRef.current || null)
    && storagePoolId === selectedStoragePoolIdRef.current;
}

export function useWorkQueueRuntime(options: WorkQueueRuntimeOptions): WorkQueueRuntimeState {
  const [capabilityApprovals, setCapabilityApprovals] = useState<CapabilityApproval[]>([]);
  const [operations, setOperations] = useState<FileOperation[]>([]);
  const [fileBatches, setFileBatches] = useState<FileBatch[]>([]);
  const [dockerOperations, setDockerOperations] = useState<DockerOperation[]>([]);
  const [vmOperations, setVmOperations] = useState<VmOperation[]>([]);
  const [operationsReady, setOperationsReady] = useState(false);
  const queueRefreshRef = useRef<TrailingSingleFlight | null>(null);
  const activeFileBatchIdsRef = useRef<Set<string>>(new Set());
  const notificationRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notificationFileListingRefreshRef = useRef(false);
  const fileBatchScopeRef = useRef<string | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const selectedStoragePoolId = options.selectedStoragePoolIdRef.current;

  const recordOperation = useCallback((operation: FileOperation) => {
    setOperations((current) => prependFileOperation(current, operation));
  }, []);

  const performWorkQueueRefresh = useCallback(async (): Promise<void> => {
    const context = optionsRef.current;
    const queueSessionId = context.activeSessionIdRef.current || null;
    const queueStoragePoolId = context.selectedStoragePoolIdRef.current;
    const notificationsAtStart = notificationRevision();
    try {
      const [nextApprovals, nextOperations, nextFileBatches, nextDockerOperations, nextVmOperations, nextNotifications] = await Promise.all([
        queueSessionId ? getApprovals(queueSessionId) : Promise.resolve({ capabilityApprovals: [] }),
        getOperations(),
        getFileBatches({ storagePoolId: queueStoragePoolId }),
        getDockerOperations(),
        getVmOperations(),
        getNotifications()
      ]);
      if (!queueScopeIsCurrent(queueSessionId, queueStoragePoolId, context.activeSessionIdRef, context.selectedStoragePoolIdRef)) {
        return;
      }
      setCapabilityApprovals(nextApprovals.capabilityApprovals);
      setOperations(filterOperationsByStoragePool(nextOperations, queueStoragePoolId));
      setFileBatches(nextFileBatches);
      setDockerOperations(nextDockerOperations);
      setVmOperations(nextVmOperations);
      if (notificationsAtStart === notificationRevision()) context.applyNotificationList(nextNotifications);
      setOperationsReady(true);
    } catch (error: unknown) {
      if (!queueScopeIsCurrent(queueSessionId, queueStoragePoolId, context.activeSessionIdRef, context.selectedStoragePoolIdRef)) {
        return;
      }
      context.onError(toErrorMessage(error));
    }
  }, []);

  const refreshWorkQueues = useCallback((): Promise<void> => {
    queueRefreshRef.current ??= createTrailingSingleFlight(performWorkQueueRefresh);
    return queueRefreshRef.current.request();
  }, [performWorkQueueRefresh]);

  const refreshFileBatches = useCallback(async (): Promise<void> => {
    const context = optionsRef.current;
    const queueStoragePoolId = context.selectedStoragePoolIdRef.current;
    if (!queueStoragePoolId) {
      setFileBatches([]);
      return;
    }
    try {
      const batches = await getFileBatches({ storagePoolId: queueStoragePoolId });
      if (queueStoragePoolId === context.selectedStoragePoolIdRef.current) {
        setFileBatches(batches);
      }
    } catch (error: unknown) {
      if (queueStoragePoolId !== context.selectedStoragePoolIdRef.current) {
        return;
      }
      context.onError(toErrorMessage(error));
    }
  }, []);

  const clearPendingNotificationRefresh = useCallback(() => {
    if (notificationRefreshTimerRef.current) {
      clearTimeout(notificationRefreshTimerRef.current);
      notificationRefreshTimerRef.current = null;
    }
    notificationFileListingRefreshRef.current = false;
  }, []);

  const handleNotificationEvent = useCallback((event: AgentEvent) => {
    const context = optionsRef.current;
    const fileBatchId = typeof event.payload.fileBatchId === "string" ? event.payload.fileBatchId : null;
    if (
      fileBatchId
      && (event.type === "job.completed" || event.type === "job.failed" || event.type === "job.cancelled")
      && event.payload.storagePoolId === context.selectedStoragePoolIdRef.current
    ) {
      notificationFileListingRefreshRef.current = true;
    }
    if (notificationRefreshTimerRef.current) clearTimeout(notificationRefreshTimerRef.current);
    notificationRefreshTimerRef.current = setTimeout(() => {
      notificationRefreshTimerRef.current = null;
      invalidateNotificationReads();
      const refreshFileListing = notificationFileListingRefreshRef.current;
      notificationFileListingRefreshRef.current = false;
      void Promise.all([
        refreshWorkQueues(),
        ...(refreshFileListing ? [context.refreshCurrentFileListingRef.current()] : [])
      ]);
    }, WORK_QUEUE_NOTIFICATION_DEBOUNCE_MS);
  }, [refreshWorkQueues]);

  useEffect(() => {
    if (!fileBatches.some(isActiveFileBatch)) return;
    const timer = window.setTimeout(() => void refreshFileBatches(), 1_000);
    return () => window.clearTimeout(timer);
  }, [fileBatches, refreshFileBatches]);

  useEffect(() => {
    if (fileBatchScopeRef.current !== selectedStoragePoolId) {
      fileBatchScopeRef.current = selectedStoragePoolId;
      activeFileBatchIdsRef.current = new Set();
      return;
    }
    const previousActiveIds = activeFileBatchIdsRef.current;
    const reachedTerminal = reachedFileBatchTerminalState(previousActiveIds, fileBatches);
    activeFileBatchIdsRef.current = activeFileBatchIds(fileBatches);
    if (!reachedTerminal) return;
    invalidateNotificationReads();
    const context = optionsRef.current;
    void Promise.all([context.refreshCurrentFileListingRef.current(), context.refreshNotifications()]);
  }, [fileBatches, selectedStoragePoolId]);

  useEffect(
    () => clearPendingNotificationRefresh,
    [clearPendingNotificationRefresh, selectedStoragePoolId]
  );

  return {
    capabilityApprovals,
    setCapabilityApprovals,
    operations,
    recordOperation,
    fileBatches,
    dockerOperations,
    vmOperations,
    operationsReady,
    refreshWorkQueues,
    handleNotificationEvent,
    clearPendingNotificationRefresh
  };
}
