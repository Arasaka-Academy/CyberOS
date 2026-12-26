import { expect, test } from "@playwright/test";
import { fixtures, stamp } from "./fixtures.js";

const downloadModule = /\/HttpDownloaderPanel(?:\.tsx|-[A-Za-z0-9_-]+\.js)(?:\?|$)/;

for (const outcome of ["slow", "missing"]) {
  test(`a ${outcome} highlighter keeps the latest editor draft readable`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await fixtures(page);
    const source = 'const original = "<img src=x>";';
    const draft = 'const latest = "<script>local</script>";';
    const meta = {
      name: "file.ts", path: "file.ts", kind: "file", isSafe: true, sizeBytes: source.length,
      modifiedAt: stamp, previewKind: "text", mimeType: "text/plain"
    };
    await page.route("**/api/files?*", route => route.fulfill({ json: { entries: [meta], git: null } }));
    await page.route("**/api/files/meta?*", route => route.fulfill({ json: { meta } }));
    await page.route("**/api/files/{text,edit-text}?*", route => route.fulfill({
      json: { path: meta.path, content: source, truncated: false, maxBytes: 65536, modifiedAt: stamp }
    }));
    const highlighter = /\/source-highlight(?:\.ts|-[\w-]+\.js)(?:\?|$)/;
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let requests = 0;
    await page.route(highlighter, async route => {
      requests++;
      await gate;
      if (outcome === "missing") await route.fulfill({ status: 404, body: "Not Found" });
      else await route.continue();
    });
    try {
      await page.goto(`${process.env.CYBEROS_MODULE_TEST_BASE_URL ?? ""}/#/app/files`);
      const file = page.locator(".file-name-text").filter({ hasText: "file.ts" });
      await expect(file).toBeVisible();
      expect(requests).toBe(0);
      await file.click();
      const preview = page.locator(".file-preview-dialog .text-preview code");
      await expect(preview).toHaveText(source);
      await expect(preview.locator("img")).toHaveCount(0);
      await expect.poll(() => requests).toBe(1);
      await page.locator(".file-preview-actions button").first().click();
      const input = page.locator(".editor-textarea");
      await expect(input).toHaveValue(source);
      await input.fill(draft);
      const displayed = page.locator(".editor-highlight code");
      await expect(displayed).toHaveText(draft);
      await expect(displayed.locator(".hljs-keyword")).toHaveCount(0);
      const response = page.waitForResponse(highlighter);
      release();
      expect((await response).status()).toBe(outcome === "missing" ? 404 : 200);
      if (outcome === "slow") await expect(displayed.locator(".hljs-keyword")).toHaveText("const");
      await expect(displayed).toHaveText(draft);
      await expect(displayed.locator("script")).toHaveCount(0);
      await expect(input).toHaveValue(draft);
      expect(requests).toBe(1);
    } finally {
      release();
    }
  });
}

for (const width of [1440, 390]) {
  test(`a missing download module preserves navigation and drafts at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await fixtures(page, "zh-CN");
    await page.route(downloadModule, route => route.fulfill({ status: 404, body: "Not Found" }));
    await page.goto(`${process.env.CYBEROS_MODULE_TEST_BASE_URL ?? ""}/#/app/agent`, { waitUntil: "domcontentloaded" });
    const draft = page.locator(".composer textarea");
    await draft.fill("尚未发送的草稿");
    await page.evaluate(() => { window.location.hash = "/app/downloads"; });

    const panel = page.locator('.workspace-stage[data-panel="downloads"]');
    await expect(panel.getByRole("alert")).toContainText("面板加载失败");
    await expect(panel.getByRole("button", { name: "重新加载页面" })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("missing-module.png") });
    if (width > 1040) {
      await page.locator('.workspace-panel-rail button[data-tooltip="文件"]').click();
    } else {
      await page.locator(".mobile-app-home:visible").click();
      await page.locator('[data-app-id="files"]').click();
    }
    await expect(page.locator(".file-browser")).toBeVisible();
    await page.evaluate(() => { window.location.hash = "/app/agent"; });
    await expect(draft).toHaveValue("尚未发送的草稿");

    await page.evaluate(() => { window.location.hash = "/app/downloads"; });
    await expect(panel.getByRole("button", { name: "重新加载页面" })).toBeVisible();
    await page.unroute(downloadModule);
    await panel.getByRole("button", { name: "重新加载页面" }).click();
    await expect(page.locator(".workspace-panel-loading")).toHaveCount(0);
    await expect(page.locator(".http-downloader-panel")).toBeVisible();
    await expect(panel.getByRole("alert").filter({ hasText: "面板加载失败" })).toHaveCount(0);
  });
}

test("map styles load only on demand and retry after a failed request", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixtures(page);
  await page.route("**/api/photos/map/settings", route => route.fulfill({ json: {
    settings: { bounds: [-180, -85, 180, 85], minZoom: 0, maxZoom: 1 },
    map: { name: "Offline", version: "1" }, download: { state: "ready" }
  } }));
  await page.route("**/api/photos/map/query", route => route.fulfill({
    json: { clusters: [], metadataIndex: { pending: false, indexed: 80, total: 80 } }
  }));
  let attempts = 0;
  const sheet = page.locator('link[rel="stylesheet"][href*="maplibre"]');
  await page.route(/\/maplibre(?:-[\w-]+)?\.css(?:\?|$)/, async route => {
    if (route.request().resourceType() !== "stylesheet") return route.continue();
    attempts++;
    if (attempts === 1) return route.fulfill({ status: 503, body: "Unavailable" });
    return route.continue();
  });
  await page.goto(`${process.env.CYBEROS_MODULE_TEST_BASE_URL ?? ""}/#/app/photos`);
  await expect(page.locator(".photo-tile")).toHaveCount(80);
  expect(attempts).toBe(0);
  const map = page.getByRole("tab", { name: "Map", exact: true });
  await map.click();
  await expect(page.getByText("Map styles failed to load. Reopen the map to retry.")).toBeVisible();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".photo-maplibre canvas")).toHaveCount(0);
  await page.getByRole("tab", { name: "Timeline", exact: true }).click();
  await expect(page.locator(".photo-maplibre")).toHaveCount(0);
  await map.click();
  await expect(sheet).toHaveCount(1);
  await expect.poll(() => sheet.evaluate(link => Boolean((link as HTMLLinkElement).sheet))).toBe(true);
  expect(attempts).toBe(2);
});

test("a terminal module that fails in the background preserves the current panel", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixtures(page);
  const terminalModule = /\/LocalTerminalPanel(?:\.tsx|-[A-Za-z0-9_-]+\.js)(?:\?|$)/;
  let releaseModule!: () => void;
  const heldModule = new Promise<void>(resolve => { releaseModule = resolve; });
  await page.route(terminalModule, async route => {
    await heldModule;
    await route.fulfill({ status: 404, body: "Not Found" });
  });
  await page.goto(`${process.env.CYBEROS_MODULE_TEST_BASE_URL ?? ""}/#/app/files`, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".file-browser")).toBeVisible();
  const requestedModule = page.waitForRequest(terminalModule);
  await page.evaluate(() => { window.location.hash = "/app/terminal"; });
  await requestedModule;
  await page.evaluate(() => { window.location.hash = "/app/files"; });
  await expect(page.locator(".file-browser")).toBeVisible();
  const failedModule = page.waitForResponse(terminalModule);
  releaseModule();
  await failedModule;
  await expect(page.locator(".file-browser")).toBeVisible();
  await expect(page.locator("[data-panel-error]")).toHaveCount(0);
  await page.evaluate(() => { window.location.hash = "/app/terminal"; });
  await expect(page.locator('[data-panel-error="terminal"]')).toContainText("Unable to load this panel");
  await expect(page.getByRole("button", { name: "Reload page", exact: true })).toBeVisible();
});
