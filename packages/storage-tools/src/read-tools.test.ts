import { lstat, mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorageWorkspace } from "@cyberos/shared";
import { listDir, readText, searchFiles } from "./read-tools.js";

vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs/promises")>();
  return { ...fs, readdir: vi.fn(fs.readdir), lstat: vi.fn(fs.lstat) };
});

let tempDir: string;
let rootDir: string;
let root: StorageWorkspace;

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "cyberos-read-"));
  rootDir = path.join(tempDir, "root");
  await mkdir(rootDir);
  await mkdir(path.join(rootDir, "photos"));
  await writeFile(path.join(rootDir, "notes.txt"), "alpha beta");
  await writeFile(path.join(rootDir, "photos", "summer.txt"), "sun");
  await writeFile(path.join(tempDir, "outside.txt"), "outside");
  await symlink(path.join(tempDir, "outside.txt"), path.join(rootDir, "escape.txt"));
  root = {
    path: rootDir
  };
});

afterEach(async () => {
  vi.resetAllMocks();
  await rm(tempDir, { recursive: true, force: true });
});

describe("read-only storage tools", () => {
  it("lists directories first and marks unsafe symlinks", async () => {
    const entries = await listDir(root, ".");

    expect(entries[0]?.name).toBe("photos");
    expect(entries.find((entry) => entry.name === "escape.txt")?.isSafe).toBe(false);
  });

  it("reads bounded UTF-8 text", async () => {
    const preview = await readText(root, "notes.txt", 5);

    expect(preview.content).toBe("alpha");
    expect(preview.truncated).toBe(true);
  });

  it("searches filenames recursively inside the root", async () => {
    const matches = await searchFiles(root, { query: "summer" });

    expect(matches.map((entry) => entry.path)).toContain("photos/summer.txt");
  });

  it.each(["EACCES", "EPERM", "ENOENT", "ENOTDIR"])("skips a child directory on %s but preserves explicit path errors", async (code) => {
    const error = Object.assign(new Error("unavailable"), { code });
    const fs = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
    vi.mocked(readdir).mockImplementationOnce(fs.readdir).mockRejectedValueOnce(error);
    const matches = await searchFiles(root, { query: ".txt" });
    expect(matches.map((entry) => entry.path)).toContain("notes.txt");
    expect(matches.map((entry) => entry.path)).not.toContain("photos/summer.txt");

    vi.mocked(readdir).mockRejectedValueOnce(error);
    await expect(searchFiles(root, { query: "summer", path: "photos" })).rejects.toBe(error);
  });

  it("skips a vanished entry but propagates unexpected filesystem errors", async () => {
    vi.mocked(lstat).mockRejectedValueOnce(Object.assign(new Error("gone"), { code: "ENOENT" }));
    await expect(searchFiles(root, { path: "photos", query: "summer" })).resolves.toEqual([]);
    const error = Object.assign(new Error("disk error"), { code: "EIO" });
    vi.mocked(lstat).mockRejectedValueOnce(error);
    await expect(searchFiles(root, { query: "summer" })).rejects.toBe(error);
  });
});
