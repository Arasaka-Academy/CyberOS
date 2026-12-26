import { randomUUID } from "node:crypto";
import type { Statement } from "better-sqlite3";
import type { FileBatchItemStatus, FileBatchOperation, FileBatchRecord } from "@cyberos/shared";
import type { CyberOsDatabase } from "../connection.js";
import {
  createOperationNotification,
  updateOperationNotificationForOperation
} from "./operation-notifications.js";

export interface FileBatchItemRecord {
  id: string;
  batchId: string;
  ordinal: number;
  sourcePath: string;
  targetPath: string | null;
  trashEntryId: string | null;
  operationId: string;
  status: FileBatchItemStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimedFileBatchItem {
  batch: FileBatchRecord;
  item: FileBatchItemRecord;
}

interface FileBatchRow {
  id: string;
  storage_pool_id: string;
  operation: FileBatchOperation;
  target_directory: string | null;
  status: FileBatchRecord["status"];
  total_count: number;
  completed_count: number;
  success_count: number;
  failed_count: number;
  cancelled_count: number;
  current_source_path: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
  failures_json: string;
}

interface FileBatchItemRow {
  id: string;
  batch_id: string;
  ordinal: number;
  source_path: string;
  target_path: string | null;
  trash_entry_id: string | null;
  operation_id: string;
  status: FileBatchItemStatus;
  error: string | null;
  created_at: string;
  updated_at: string;
}

const BATCH_COLUMNS = `
  id, storage_pool_id, operation, target_directory, status,
  total_count, completed_count, success_count, failed_count, cancelled_count,
  current_source_path, error, created_at, updated_at, finished_at,
  (
    SELECT json_group_array(json_object('sourcePath', source_path, 'error', error))
    FROM (
      SELECT source_path, error FROM file_batch_items
      WHERE batch_id = batch.id AND status = 'failed' AND error IS NOT NULL
      ORDER BY ordinal LIMIT 10
    )
  ) AS failures_json
`;

const ITEM_COLUMNS = `
  id, batch_id, ordinal, source_path, target_path, trash_entry_id,
  operation_id, status, error, created_at, updated_at
`;

export function createFileBatch(
  db: CyberOsDatabase,
  input: {
    storagePoolId: string;
    operation: FileBatchOperation;
    targetDirectory?: string | null;
    summary: string;
    items: Array<{ sourcePath: string; targetPath?: string | null; trashEntryId?: string | null }>;
  }
): FileBatchRecord {
  if (!input.items.length) throw new Error("File batch must contain at least one item");
  const now = new Date().toISOString();
  const batchId = randomUUID();
  const duplicateQuery = db.prepare(`
    SELECT i.source_path
    FROM file_batch_items i JOIN file_batches b ON b.id = i.batch_id
    WHERE b.storage_pool_id = ? AND i.source_path = ?
      AND b.status IN ('queued', 'running')
    LIMIT 1
  `);

  db.transaction(() => {
    const duplicatePaths = input.items
      .map((item) => duplicateQuery.pluck().get(input.storagePoolId, item.sourcePath) as string | undefined)
      .filter((sourcePath): sourcePath is string => Boolean(sourcePath));
    if (duplicatePaths.length) throw new FileBatchConflictError([...new Set(duplicatePaths)]);

    db.prepare(`
      INSERT INTO file_batches (
        id, storage_pool_id, operation, target_directory, status,
        total_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'queued', ?, ?, ?)
    `).run(
      batchId, input.storagePoolId, input.operation,
      input.targetDirectory ?? null, input.items.length, now, now
    );
    const insertItem = db.prepare(`
      INSERT INTO file_batch_items (
        id, batch_id, ordinal, source_path, target_path, trash_entry_id,
        operation_id, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)
    `);
    input.items.forEach((item, ordinal) => {
      insertItem.run(
        randomUUID(), batchId, ordinal, item.sourcePath, item.targetPath ?? null,
        item.trashEntryId ?? (input.operation === "trash" ? randomUUID() : null),
        randomUUID(), now, now
      );
    });
    createOperationNotification(db, {
      operationId: batchId,
      kind: "file",
      status: "running",
      summary: input.summary,
      now: new Date(now)
    });
  }).immediate();
  return getRequiredFileBatch(db, batchId);
}

export class FileBatchConflictError extends Error {
  constructor(readonly sourcePaths: string[]) {
    super("One or more files already have an active batch operation");
    this.name = "FileBatchConflictError";
  }
}

// Keep only the three compiled reads per connection. Each call still reads the current transaction.
interface BatchReads {
  byId?: Statement<[string], FileBatchRow>;
  byPool?: Statement<[string, number], FileBatchRow>;
  allPools?: Statement<[number], FileBatchRow>;
}
const batchReads = new WeakMap<CyberOsDatabase, BatchReads>();

function readsFor(db: CyberOsDatabase): BatchReads {
  let reads = batchReads.get(db);
  if (!reads) {
    reads = {};
    batchReads.set(db, reads);
  }
  return reads;
}

export function getFileBatch(db: CyberOsDatabase, id: string): FileBatchRecord | null {
  const reads = readsFor(db);
  reads.byId ??= db.prepare(`SELECT ${BATCH_COLUMNS} FROM file_batches AS batch WHERE id = ?`);
  const row = reads.byId.get(id);
  return row ? mapFileBatch(row) : null;
}

export function listFileBatches(
  db: CyberOsDatabase,
  input: { storagePoolId?: string; limit?: number } = {}
): FileBatchRecord[] {
  const reads = readsFor(db);
  const limit = Math.max(1, Math.min(input.limit ?? 50, 100));
  if (input.storagePoolId) {
    reads.byPool ??= db.prepare(`
      SELECT ${BATCH_COLUMNS} FROM file_batches AS batch
      WHERE storage_pool_id = ? ORDER BY created_at DESC LIMIT ?
    `);
    return reads.byPool.all(input.storagePoolId, limit).map(mapFileBatch);
  }
  // Only the pool-specific index provides creation order. Page first when sorting all pools.
  reads.allPools ??= db.prepare(`
    SELECT ${BATCH_COLUMNS} FROM (
      SELECT * FROM file_batches ORDER BY created_at DESC LIMIT ?
    ) AS batch ORDER BY created_at DESC
  `);
  return reads.allPools.all(limit).map(mapFileBatch);
}

export function recoverInterruptedFileBatches(db: CyberOsDatabase): number {
  const now = new Date().toISOString();
  return db.transaction(() => {
    const items = db.prepare(`
      UPDATE file_batch_items SET status = 'queued', error = NULL, updated_at = ?
      WHERE status = 'running' AND batch_id IN (SELECT id FROM file_batches WHERE status = 'running')
    `).run(now).changes;
    db.prepare(`
      UPDATE file_batches SET status = 'queued', current_source_path = NULL, updated_at = ?
      WHERE status = 'running'
    `).run(now);
    return items;
  }).immediate();
}

export function claimNextFileBatchItem(db: CyberOsDatabase): ClaimedFileBatchItem | null {
  const now = new Date().toISOString();
  return db.transaction(() => {
    // Only the first queued item in each batch can win, including batches with equal timestamps.
    const candidate = db.prepare(`
      SELECT i.id, i.batch_id
      FROM file_batches b JOIN file_batch_items i ON i.rowid = (
        SELECT rowid FROM file_batch_items
        WHERE status = 'queued' AND batch_id = b.id ORDER BY ordinal LIMIT 1
      )
      WHERE b.status IN ('queued', 'running')
      ORDER BY b.created_at, i.ordinal, b.id LIMIT 1
    `).get() as { id: string; batch_id: string } | undefined;
    if (!candidate) return null;
    const itemRow = db.prepare(`
      UPDATE file_batch_items SET status = 'running', error = NULL, updated_at = ?
      WHERE id = ? AND status = 'queued' RETURNING ${ITEM_COLUMNS}
    `).get(now, candidate.id) as FileBatchItemRow | undefined;
    if (!itemRow) return null;
    db.prepare(`
      UPDATE file_batches SET status = 'running', current_source_path = ?, error = NULL, updated_at = ?
      WHERE id = ? AND status IN ('queued', 'running')
    `).run(itemRow.source_path, now, candidate.batch_id);
    updateOperationNotificationForOperation(db, {
      operationId: candidate.batch_id,
      status: "running",
      now: new Date(now)
    });
    return { batch: getRequiredFileBatch(db, candidate.batch_id), item: mapFileBatchItem(itemRow) };
  }).immediate();
}

export function finishFileBatchItem(
  db: CyberOsDatabase,
  input: { itemId: string; status: Extract<FileBatchItemStatus, "completed" | "failed">; error?: string | null }
): { batch: FileBatchRecord; finalStatus: Extract<FileBatchRecord["status"], "completed" | "failed" | "cancelled"> | null } {
  const now = new Date().toISOString();
  return db.transaction(() => {
    const item = db.prepare(`SELECT ${ITEM_COLUMNS} FROM file_batch_items WHERE id = ?`)
      .get(input.itemId) as FileBatchItemRow | undefined;
    if (!item) throw new Error("File batch item not found");
    db.prepare(`
      UPDATE file_batch_items SET status = ?, error = ?, updated_at = ?
      WHERE id = ? AND status = 'running'
    `).run(input.status, input.error ?? null, now, item.id);

    const batch = getRequiredFileBatch(db, item.batch_id);
    if (batch.status === "cancelled") {
      db.prepare(`UPDATE file_batch_items SET status = 'cancelled', updated_at = ?
        WHERE batch_id = ? AND status = 'queued'`).run(now, batch.id);
    }
    refreshBatchCounts(db, batch.id, now);
    const activeCount = Number(db.prepare(`
      SELECT COUNT(*) FROM file_batch_items WHERE batch_id = ? AND status IN ('queued', 'running')
    `).pluck().get(batch.id) ?? 0);
    let finalStatus: Extract<FileBatchRecord["status"], "completed" | "failed" | "cancelled"> | null = null;
    if (activeCount === 0) {
      const refreshed = getRequiredFileBatch(db, batch.id);
      finalStatus = batch.status === "cancelled" ? "cancelled" : refreshed.failedCount ? "failed" : "completed";
      const error = finalStatus === "failed"
        ? `${refreshed.failedCount} of ${refreshed.totalCount} file operations failed`
        : null;
      db.prepare(`
        UPDATE file_batches SET status = ?, error = ?, current_source_path = NULL,
          finished_at = ?, updated_at = ? WHERE id = ?
      `).run(finalStatus, error, now, now, batch.id);
      updateOperationNotificationForOperation(db, {
        operationId: batch.id,
        status: finalStatus === "completed" ? "succeeded" : finalStatus,
        error,
        now: new Date(now)
      });
    } else {
      db.prepare("UPDATE file_batches SET current_source_path = NULL, updated_at = ? WHERE id = ?").run(now, batch.id);
    }
    return { batch: getRequiredFileBatch(db, batch.id), finalStatus };
  }).immediate();
}

export function cancelFileBatch(db: CyberOsDatabase, batchId: string): FileBatchRecord | null {
  const now = new Date().toISOString();
  return db.transaction(() => {
    const batch = getFileBatch(db, batchId);
    if (!batch) return null;
    if (batch.status === "completed" || batch.status === "failed") return batch;
    db.prepare(`UPDATE file_batches SET status = 'cancelled', error = NULL, updated_at = ? WHERE id = ?`).run(now, batch.id);
    db.prepare(`UPDATE file_batch_items SET status = 'cancelled', updated_at = ?
      WHERE batch_id = ? AND status = 'queued'`).run(now, batch.id);
    refreshBatchCounts(db, batch.id, now);
    const running = Number(db.prepare(`
      SELECT COUNT(*) FROM file_batch_items WHERE batch_id = ? AND status = 'running'
    `).pluck().get(batch.id) ?? 0);
    if (!running) {
      db.prepare(`UPDATE file_batches SET current_source_path = NULL,
        finished_at = COALESCE(finished_at, ?), updated_at = ? WHERE id = ?`).run(now, now, batch.id);
    }
    updateOperationNotificationForOperation(db, {
      operationId: batch.id,
      status: "cancelled",
      now: new Date(now)
    });
    return getRequiredFileBatch(db, batch.id);
  }).immediate();
}

function refreshBatchCounts(db: CyberOsDatabase, batchId: string, now: string): void {
  db.prepare(`
    UPDATE file_batches
    SET completed_count = (SELECT COUNT(*) FROM file_batch_items WHERE batch_id = ? AND status IN ('completed', 'failed', 'cancelled')),
        success_count = (SELECT COUNT(*) FROM file_batch_items WHERE batch_id = ? AND status = 'completed'),
        failed_count = (SELECT COUNT(*) FROM file_batch_items WHERE batch_id = ? AND status = 'failed'),
        cancelled_count = (SELECT COUNT(*) FROM file_batch_items WHERE batch_id = ? AND status = 'cancelled'),
        updated_at = ?
    WHERE id = ?
  `).run(batchId, batchId, batchId, batchId, now, batchId);
}

function getRequiredFileBatch(db: CyberOsDatabase, id: string): FileBatchRecord {
  const batch = getFileBatch(db, id);
  if (!batch) throw new Error("File batch not found");
  return batch;
}

function mapFileBatch(row: FileBatchRow): FileBatchRecord {
  return {
    id: row.id,
    storagePoolId: row.storage_pool_id,
    operation: row.operation,
    targetDirectory: row.target_directory,
    status: row.status,
    totalCount: row.total_count,
    completedCount: row.completed_count,
    successCount: row.success_count,
    failedCount: row.failed_count,
    cancelledCount: row.cancelled_count,
    currentSourcePath: row.current_source_path,
    error: row.error,
    failures: JSON.parse(row.failures_json) as FileBatchRecord["failures"],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    finishedAt: row.finished_at
  };
}

function mapFileBatchItem(row: FileBatchItemRow): FileBatchItemRecord {
  return {
    id: row.id,
    batchId: row.batch_id,
    ordinal: row.ordinal,
    sourcePath: row.source_path,
    targetPath: row.target_path,
    trashEntryId: row.trash_entry_id,
    operationId: row.operation_id,
    status: row.status,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
