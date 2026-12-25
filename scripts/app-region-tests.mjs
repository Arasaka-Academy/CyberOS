/**
 * [INPUT]: 应用浏览器夹具、隔离的存储池与媒体数据、Playwright 断言。
 * [OUTPUT]: 注册聊天草稿、文件搜索、操作记录、提示与播放器生命周期的跨区域回归。
 * [POS]: 复用聊天入口的浏览器验收子集，不访问真实存储或播放设备。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { URL } from "node:url";
import { detail, playback, title } from "./lib/tv-browser-fixture.mjs";

export function registerAppRegionTests({ openChat, ready, timestamp, expect }) {
  const pool = { id: "pool-1", mountpoint: "/cyberos/data/pool-1", status: "ready", filesystem: "ext4" };
  const files = {
    "/api/system/storage": { storage: { pools: [pool], drives: [] } },
    "/api/files": { entries: [], git: null }
  };

  test("chat draft and file search survive desktop and mobile navigation", async t => {
    const result = { path: "notes.txt", name: "notes.txt", sizeBytes: 20, mtimeMs: Date.parse(timestamp), extractionStatus: "indexed" };
    const { page, errors } = await openChat(t, { reducedMotion: "reduce", apiFixtures: {
      ...files,
      "/api/search": { files: [result], nextCursor: null }
    } });
    await ready(page);
    const composer = page.locator(".composer textarea");
    const search = page.locator(".workspace-search-controls input");
    const match = page.locator(".is-search-result .file-name-text");
    const dock = page.locator(".mobile-home-dock");
    await expect(search).toBeEnabled();
    await composer.fill("Keep this draft");
    await search.fill("notes");
    await expect(search).toHaveValue("notes");
    await search.press("Enter");
    await expect(match).toHaveText("notes.txt");
    const rootReads = [];
    page.on("request", request => {
      if (new URL(request.url()).pathname === "/api/files") rootReads.push(request.url());
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(composer).toHaveValue("Keep this draft");
    await page.locator(".mobile-app-home:visible").click();
    await expect(composer).toHaveCount(0);
    await dock.locator('[data-app-id="files"]').click();
    await expect(dock).toHaveCount(0);
    await expect(search).toHaveValue("notes");
    await expect(match).toHaveText("notes.txt");
    await page.locator(".mobile-app-home:visible").click();
    await dock.locator('[data-app-id="agent"]').click();
    await expect(composer).toHaveValue("Keep this draft");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator(".agent-playback-button")).toBeVisible();
    await expect(match).toHaveText("notes.txt");
    await expect(composer).toHaveValue("Keep this draft");
    assert.deepEqual(rootReads, []);
    assert.deepEqual(errors, []);
  });

  test("new folder appears once in recent operations before and after queue refresh", async t => {
    const operation = {
      id: "mkdir-1", operation: "mkdir", sourcePath: null, targetPath: "Notes", status: "applied",
      metadata: { storagePoolId: pool.id }, createdAt: timestamp
    };
    const { page, errors, mutations } = await openChat(t, { reducedMotion: "reduce", apiFixtures: {
      ...files, "/api/files/mutations": { operation, targetPath: operation.targetPath }
    } });
    await ready(page);
    await page.getByRole("button", { name: "New folder", exact: true }).click();
    await page.getByRole("textbox", { name: "Folder name" }).fill("Notes");

    // Hold the queue read so the first assertion must come from the local mutation result.
    const refresh = Promise.withResolvers();
    await page.route("**/api/operations", async route => {
      await refresh.promise;
      await route.fulfill({ json: { operations: [operation, { ...operation, id: "mkdir-2", targetPath: "Other" }] } });
    });
    const paths = page.locator(".activity-operation-list small");
    const notice = page.locator('.app-notification[data-tone="success"]');
    try {
      await page.getByRole("button", { name: "Create folder", exact: true }).click();
      await expect(notice).toContainText("Operation completed.");
      await page.getByRole("button", { name: "Recent operations" }).click();
      await expect(paths).toHaveText(["Notes"]);
    } finally {
      refresh.resolve();
    }
    await expect(paths).toHaveText(["Notes", "Other"]);
    await notice.getByRole("button", { name: "Dismiss notification" }).click();
    await expect(notice).toHaveCount(0);
    assert.deepEqual(mutations, ["/api/files/mutations"]);
    assert.deepEqual(errors, []);
  });

  test("browser player keeps the same video node across desktop, mobile home and files", async t => {
    // Keep the stream queued so this checks the player lifecycle without requiring a decoder.
    const session = {
      id: "stream-1", fileId: detail.nextFileId, state: "queued", mode: "direct", startPositionSeconds: 0,
      durationSeconds: 120, tracks: [], audioTrack: null, subtitleTrack: null, error: null, reason: null, url: ""
    };
    const { page, errors, mutations } = await openChat(t, { reducedMotion: "reduce", apiFixtures: {
      "/api/media/home": { continueWatching: [], recentlyAdded: [title], movies: [], series: [title], watchlist: [], upNext: [], collections: [] },
      "/api/media/collections": { collections: [] },
      "/api/media/sources": { sources: [] },
      "/api/media/filter-options": { years: [title.year], genres: title.genres },
      [`/api/media/titles/${title.id}`]: { title: detail },
      "/api/playback/status": { status: playback },
      "/api/music/player": { status: playback.music },
      "/api/media/playback-sessions": { session },
      [`/api/media/playback-sessions/${session.id}`]: { session }
    } });
    await ready(page);
    await page.locator(".workspace-panel-rail").getByRole("button", { name: "Video", exact: true }).click();
    await page.locator(".video-poster").first().click();
    await page.getByRole("button", { name: "Play here" }).click();
    const video = page.locator(".browser-player video");
    await expect(video).toBeVisible();
    const original = await video.elementHandle();
    const assertSamePlayer = async () => {
      assert.ok(await video.evaluate((node, first) => node === first, original));
    };
    await page.getByRole("button", { name: "Minimize player" }).click();
    await expect(video).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".mobile-app-home:visible").click();
    const filesButton = page.locator('.mobile-home-dock [data-app-id="files"]');
    await expect(filesButton).toBeVisible();
    await assertSamePlayer();
    await filesButton.click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-mobile-route", "files");
    await assertSamePlayer();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator(".agent-playback-button")).toBeVisible();
    await assertSamePlayer();
    assert.deepEqual(mutations.filter(path => path.startsWith("/api/media/")), ["/api/media/playback-sessions"]);
    assert.deepEqual(errors, []);
  });
}
