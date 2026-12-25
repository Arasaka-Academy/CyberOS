import { describe, expect, it } from "vitest";
import type { FileEntry, FileMeta, FileOperation, SaveEditableTextResult } from "../api.js";
import {
  editorSaveBelongsToStoragePool,
  updateEntriesAfterEditorSave
} from "./use-workspace-actions.js";

function operation(id: string, storagePoolId?: string): FileOperation {
  return {
    id,
    operation: "edit",
    sourcePath: "notes.txt",
    targetPath: null,
    status: "completed",
    metadata: storagePoolId ? { storagePoolId } : {},
    createdAt: "2026-12-25T00:00:00.000Z"
  };
}

function meta(path: string): FileMeta {
  return {
    path,
    name: path.split("/").pop() ?? path,
    kind: "file",
    mimeType: "text/plain",
    previewKind: "text",
    sizeBytes: 42,
    modifiedAt: "2026-12-25T00:01:00.000Z"
  };
}

function saveResult(storagePoolId?: string): SaveEditableTextResult {
  return {
    meta: meta("notes.txt"),
    textPreview: { path: "notes.txt", content: "updated", truncated: false, maxBytes: 100 },
    operation: operation("edit-1", storagePoolId)
  };
}

describe("workspace action boundaries", () => {
  it("accepts editor saves without a pool and rejects saves from another pool", () => {
    expect(editorSaveBelongsToStoragePool(saveResult(), "pool-1")).toBe(true);
    expect(editorSaveBelongsToStoragePool(saveResult("pool-1"), "pool-1")).toBe(true);
    expect(editorSaveBelongsToStoragePool(saveResult("pool-2"), "pool-1")).toBe(false);
  });

  it("updates only the matching file entry with the saved metadata", () => {
    const entries: FileEntry[] = [
      { name: "notes.txt", path: "notes.txt", kind: "file", sizeBytes: 1, modifiedAt: "old", isSafe: true },
      { name: "other.txt", path: "other.txt", kind: "file", sizeBytes: 2, modifiedAt: "old", isSafe: true }
    ];
    const next = updateEntriesAfterEditorSave(entries, meta("notes.txt"));
    expect(next[0]).toMatchObject({ sizeBytes: 42, modifiedAt: "2026-12-25T00:01:00.000Z" });
    expect(next[1]).toEqual(entries[1]);
  });
});
