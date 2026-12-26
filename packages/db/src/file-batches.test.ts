import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelFileBatch,
  claimNextFileBatchItem,
  claimNextJob,
  createFileBatch,
  FileBatchConflictError,
  finishFileBatchItem,
  getFileBatch,
  listFileBatches,
  openCyberOsDb,
  type CyberOsDatabase
} from "./index.js";

let tempDir: string;
let db: CyberOsDatabase;

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "cyberos-file-batches-"));
  db = openCyberOsDb(path.join(tempDir, "cyberos.sqlite"));
});

afterEach(async () => {
  db.close();
  await rm(tempDir, { recursive: true, force: true });
});

function createBatch(sourcePaths = ["pool/a.txt", "pool/b.txt"]) {
  return createFileBatch(db, {
        storagePoolId: "pool-1",
    operation: "trash",
    summary: "Trash selected items",
    items: sourcePaths.map((sourcePath) => ({ sourcePath }))
  });
}

describe("file batch repository", () => {
  it("reuses reads across pool bindings without caching results or sharing connections", () => {
    const other = openCyberOsDb(":memory:");
    try {
      const batch = createBatch(["pool/a.txt"]);
      const prepare = vi.spyOn(db, "prepare");
      expect(listFileBatches(db, { storagePoolId: "pool-2" })).toEqual([]);
      expect(listFileBatches(db, { storagePoolId: "pool-1" })).toEqual([batch]);
      expect(prepare).toHaveBeenCalledOnce();
      prepare.mockRestore();
      expect(listFileBatches(other, { storagePoolId: "pool-1" })).toEqual([]);
      expect(getFileBatch(other, batch.id)).toBeNull();
      const cancelled = cancelFileBatch(db, batch.id);
      expect(cancelled?.status).toBe("cancelled");
      expect(listFileBatches(db, { storagePoolId: "pool-1" })).toEqual([cancelled]);
    } finally {
      other.close();
    }
  });

  it("lists batches in one query with the first ten reported failures per batch", () => {
    const paths = Array.from({ length: 13 }, (_, i) => `pool/文件"${i}.txt`);
    const failed = createBatch(paths);
    for (const [i, sourcePath] of paths.entries()) {
      const { item } = claimNextFileBatchItem(db)!;
      expect(item.sourcePath).toBe(sourcePath);
      finishFileBatchItem(db, { itemId: item.id, status: "failed", error: i === 0 ? null : `error\n${i}` });
    }
    db.prepare("UPDATE file_batches SET created_at = ? WHERE id = ?").run("2000-01-01T00:00:00.000Z", failed.id);
    const pending = createBatch(["pool/queued.txt"]);
    createFileBatch(db, {
      storagePoolId: "pool-2", operation: "trash", summary: "Other pool", items: [{ sourcePath: "other.txt" }]
    });

    const prepare = vi.spyOn(db, "prepare");
    const batches = listFileBatches(db, { storagePoolId: "pool-1" });
    expect(prepare).toHaveBeenCalledOnce();
    prepare.mockRestore();
    expect(batches).toEqual([pending, getFileBatch(db, failed.id)]);
    expect(batches[0]?.failures).toEqual([]);
    expect(batches[1]?.failures).toEqual(paths.slice(1, 11).map((sourcePath, i) => ({
      sourcePath, error: `error\n${i + 1}`
    })));
    expect(listFileBatches(db, { storagePoolId: "pool-1", limit: 1 })).toEqual([pending]);
  });

  it("claims by creation time then ordinal across batches sharing a timestamp", () => {
    const left = createBatch(["pool/a", "pool/b"]);
    const right = createBatch(["pool/c", "pool/d"]);
    const later = createBatch(["pool/e"]);
    db.prepare("UPDATE file_batches SET created_at = ? WHERE id IN (?, ?)").run(
      "2000-01-01T00:00:00.000Z", left.id, right.id
    );

    const [first, second] = [left.id, right.id].sort();
    const claimed = Array.from({ length: 5 }, () => claimNextFileBatchItem(db)!.item);
    expect(claimed.map(item => [item.batchId, item.ordinal])).toEqual([
      [first, 0], [second, 0], [first, 1], [second, 1], [later.id, 0]
    ]);
    expect(claimNextFileBatchItem(db)).toBeNull();
  });

  it("keeps file batches out of the agent worker queue and aggregates partial failures", () => {
    createBatch();
    expect(claimNextJob(db, { workerId: "test-worker", leaseMs: 30_000 })).toBeNull();

    const first = claimNextFileBatchItem(db)!;
    expect(first.batch.status).toBe("running");
    expect(finishFileBatchItem(db, { itemId: first.item.id, status: "completed" }).finalStatus).toBeNull();

    const second = claimNextFileBatchItem(db)!;
    const finished = finishFileBatchItem(db, {
      itemId: second.item.id,
      status: "failed",
      error: "permission denied"
    });
    expect(finished.finalStatus).toBe("failed");
    expect(finished.batch).toMatchObject({
      completedCount: 2,
      successCount: 1,
      failedCount: 1,
      cancelledCount: 0,
      status: "failed"
    });
    expect(finished.batch.failures).toEqual([
      { sourcePath: "pool/b.txt", error: "permission denied" }
    ]);
  });

  it("rejects a duplicate active source path", () => {
    createBatch(["pool/a.txt"]);
    expect(() => createBatch(["pool/a.txt"])).toThrow(FileBatchConflictError);
  });

  it("cancels queued items after the current filesystem item", () => {
    const batch = createBatch();
    const running = claimNextFileBatchItem(db)!;
    expect(cancelFileBatch(db, batch.id)?.status).toBe("cancelled");

    const finished = finishFileBatchItem(db, { itemId: running.item.id, status: "completed" });
    expect(finished.finalStatus).toBe("cancelled");
    expect(getFileBatch(db, batch.id)).toMatchObject({
      status: "cancelled",
      successCount: 1,
      cancelledCount: 1,
      completedCount: 2
    });
    expect(claimNextJob(db, { workerId: "test-worker", leaseMs: 30_000 })).toBeNull();
  });
});
