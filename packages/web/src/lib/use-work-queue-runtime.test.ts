import { describe, expect, it } from "vitest";
import type { FileBatch, FileOperation } from "../api.js";
import {
  activeFileBatchIds,
  filterOperationsByStoragePool,
  prependFileOperation,
  queueScopeIsCurrent,
  reachedFileBatchTerminalState
} from "./use-work-queue-runtime.js";

function batch(id: string, status: FileBatch["status"]): FileBatch {
  return { id, status } as FileBatch;
}

function operation(storagePoolId: string): FileOperation {
  return { id: storagePoolId, operation: "rename", sourcePath: null, targetPath: null, status: "completed", metadata: { storagePoolId }, createdAt: "" };
}

describe("work queue runtime boundaries", () => {
  it("filters file operations to the selected storage pool", () => {
    expect(filterOperationsByStoragePool([operation("pool-1"), operation("pool-2")], "pool-1")).toHaveLength(1);
    expect(filterOperationsByStoragePool([operation("pool-1")], "")).toEqual([]);
  });

  it("keeps only the newest record for an operation and bounds history at 100", () => {
    const existing = operation("pool-1");
    const updated = { ...existing, targetPath: "new-name.txt" };
    const other = operation("pool-2");
    expect(prependFileOperation([other, existing], updated)).toEqual([updated, other]);
    const many = Array.from({ length: 100 }, (_, index) => ({ ...other, id: String(index) }));
    expect(prependFileOperation(many, updated)).toEqual([updated, ...many.slice(0, 99)]);
  });

  it("detects only active-to-terminal file batch transitions", () => {
    const previous = activeFileBatchIds([batch("running", "running"), batch("queued", "queued")]);
    expect(reachedFileBatchTerminalState(previous, [batch("running", "completed"), batch("queued", "running")])).toBe(true);
    expect(reachedFileBatchTerminalState(previous, [batch("running", "running"), batch("queued", "queued")])).toBe(false);
  });

  it("does not refresh when an active batch drops out of the listing", () => {
    const previous = activeFileBatchIds([batch("a", "running")]);
    expect(reachedFileBatchTerminalState(previous, [])).toBe(false);
    expect(reachedFileBatchTerminalState(previous, [batch("b", "completed")])).toBe(false);
  });

  it("rejects stale session or storage pool queue results", () => {
    const session = { current: "session-1" };
    const pool = { current: "pool-1" };
    expect(queueScopeIsCurrent("session-1", "pool-1", session, pool)).toBe(true);
    expect(queueScopeIsCurrent("session-2", "pool-1", session, pool)).toBe(false);
    expect(queueScopeIsCurrent("session-1", "pool-2", session, pool)).toBe(false);
  });
});
