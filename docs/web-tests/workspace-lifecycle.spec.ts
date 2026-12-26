import { expect, test, type Page } from "@playwright/test";
import { fixtures, stamp } from "./fixtures.js";

async function selectPanel(page: Page, name: string) {
  const button = page.locator(".workspace-panel-rail").getByRole("button", { name, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-current", "page");
}

test("desktop retains the terminal instance until the inactive panel enters mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixtures(page);
  await page.route("**/api/terminal/tabs", route => route.fulfill({
    json: { initialized: true, tabs: [], activeTabId: null, maxSessions: 32 }
  }));
  const modules: string[] = [];
  page.on("request", request => {
    const match = /\/(LocalTerminalPanel|PhotoLibraryPanel|HttpDownloaderPanel)(?:\.tsx|-[\w-]+\.js)$/.exec(new URL(request.url()).pathname);
    if (match) modules.push(match[1]);
  });
  await page.goto("/#/app/files");
  await expect(page.locator(".file-browser")).toBeVisible();
  const terminal = page.locator(".workspace-terminal-panel");
  await expect(terminal).toHaveCount(0);
  expect(modules).toEqual([]);

  await selectPanel(page, "Terminal");
  await expect(terminal).toContainText("No terminal sessions");
  const original = await terminal.elementHandle();
  expect(modules).toEqual(["LocalTerminalPanel"]);
  await selectPanel(page, "Photos");
  await expect(page.locator(".photo-tile")).toHaveCount(80);
  await expect(terminal).toHaveAttribute("aria-hidden", "true");
  await expect(terminal).toBeHidden();
  expect(modules).toEqual(["LocalTerminalPanel", "PhotoLibraryPanel"]);
  await selectPanel(page, "Terminal");
  await expect(terminal).toBeVisible();
  expect(await terminal.evaluate((node, previous) => node === previous, original)).toBe(true);

  await selectPanel(page, "Files");
  await page.setViewportSize({ width: 1040, height: 844 });
  await expect(page.locator(".file-browser")).toBeVisible();
  await expect(terminal).toHaveCount(0);
  await page.locator(".mobile-app-home:visible").click();
  await page.locator('[data-app-id="terminal"]').click();
  await expect(terminal).toContainText("No terminal sessions");
  await page.locator(".mobile-app-home:visible").click();
  await expect(terminal).toHaveCount(0);
});

test("switching panels preserves file sorting and search text but clears batch selection", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixtures(page);
  await page.goto("/#/app/files");
  const search = page.locator(".workspace-search-controls input");
  const column = page.locator(".file-column-sort").first();
  const rows = page.locator(".file-list-entries .file-row");
  await expect(rows).toHaveCount(100);
  await expect(page.locator(".workspace-upload-input[multiple]:not([webkitdirectory])")).toHaveCount(1);
  const folderUpload = page.locator(".workspace-upload-input[multiple][webkitdirectory][directory]");
  const originalInput = await folderUpload.elementHandle();
  await column.getByRole("button").click();
  await expect(column).toHaveAttribute("aria-sort", "descending");
  await search.fill("unfinished search");
  await rows.nth(1).press("Control+Space");
  await expect(rows.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".file-batch-toolbar")).toBeVisible();

  await selectPanel(page, "Photos");
  await expect(page.locator(".photo-tile")).toHaveCount(80);
  expect(await folderUpload.evaluate((node, previous) => node === previous, originalInput)).toBe(true);
  await selectPanel(page, "Files");
  await expect(rows).toHaveCount(100);
  await expect(column).toHaveAttribute("aria-sort", "descending");
  await expect(search).toHaveValue("unfinished search");
  await expect(page.locator('.file-row[aria-selected="true"]')).toHaveCount(0);
  await expect(page.locator(".file-batch-toolbar")).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`the last file stays reachable and interactive after scrolling at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await fixtures(page);
    await page.goto("/#/app/files");
    const list = page.locator(".file-list");
    const rows = list.locator(".file-list-entries .file-row");
    await expect(rows).toHaveCount(100);
    const last = rows.last();
    await expect(last).not.toBeInViewport();
    const height = await list.evaluate(node => {
      const total = node.scrollHeight;
      node.scrollTop = total;
      return total;
    });
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(last.locator(".file-name-text")).toBeVisible();
    if (width === 390) {
      const more = last.locator(".file-action-button-more");
      await more.click();
      await expect(page.getByRole("menuitem").first()).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(more).toBeFocused();
    } else {
      await last.press("Control+Space");
      await expect(last).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Escape");
      await expect(last).toHaveAttribute("aria-selected", "false");
      // Rows measured on mobile must not inflate the desktop scroll range.
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(last.locator(".mobile-file-meta")).toBeVisible();
      await list.evaluate(node => { node.scrollTop = node.scrollHeight; });
      await expect(last).toBeInViewport({ ratio: 1 });
      await list.evaluate(node => { node.scrollTop = 0; });
      await expect(rows.first()).toBeInViewport();
      await page.setViewportSize({ width, height: 844 });
      await expect(last.locator(".mobile-file-meta")).toHaveCount(0);
    }
    await expect.poll(() => list.evaluate(node => node.scrollHeight)).toBe(height);
  });
}

test("file menu and rename dialog restore focus on cancel and lock during submission", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixtures(page);
  const requests: unknown[] = [];
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/files/mutations", async route => {
    requests.push(route.request().postDataJSON());
    await pending;
    await route.fulfill({ json: { operation: {
      id: "rename-1", operation: "rename", status: "applied", sourcePath: "file-1.txt",
      targetPath: "Notes.txt", createdAt: stamp, metadata: { reversible: true }
    } } });
  });
  await page.goto("/#/app/files");
  const more = page.getByRole("button", { name: /^More actions for 001 / });
  const menu = page.getByRole("menu", { name: /^More actions for 001 / });
  const rename = menu.getByRole("menuitem", { name: "Rename" });
  const dialog = page.getByRole("dialog", { name: /^001 / });
  const input = dialog.getByRole("textbox");
  const submit = dialog.getByRole("button", { name: "Rename" });
  await more.click();
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await expect(rename).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(input).toHaveValue(/^001 /);
  await expect(submit).toBeDisabled();
  await input.fill("invalid/name");
  await expect(submit).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(more).toBeFocused();
  expect(requests).toEqual([]);

  await more.click();
  await rename.click();
  await expect(input).toHaveValue(/^001 /);
  await input.fill("  Notes.txt  ");
  try {
    await submit.click();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog.locator('[type="submit"]')).toHaveAttribute("aria-busy", "true");
  } finally {
    release();
  }
  await expect(dialog).toHaveCount(0);
  expect(requests).toEqual([{ storagePoolId: "pool-1", operation: "rename", sourcePath: "file-1.txt", targetName: "Notes.txt" }]);
});

test("desktop file actions validate paths, retain failed drafts and cancel without writing", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await fixtures(page);
  const writes: unknown[] = [];
  await page.route("**/api/files/**", async route => {
    if (route.request().method() !== "POST") return route.fallback();
    writes.push(route.request().postDataJSON());
    await route.fulfill({ status: 409, json: { error: "Destination exists" } });
  });
  await page.goto("/#/app/files");
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox");
  const submit = dialog.locator('[type="submit"]');
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  await page.getByRole("button", { name: "New folder", exact: true }).click();
  for (const invalid of [" ", ".", "..", "parent/folder", "parent\\folder"]) {
    await input.fill(invalid);
    await expect(submit).toBeDisabled();
  }
  await input.fill("Documents");
  await expect(submit).toBeEnabled();
  await cancel.click();

  const rows = page.locator(".file-list-entries .file-row");
  const folder = rows.filter({ has: page.getByText("Documents", { exact: true }) });
  await folder.press("Control+Space");
  await rows.filter({ has: page.getByText(/^001 /) }).press("Control+Space");
  await page.getByRole("button", { name: "Delete selected items" }).click();
  await expect(dialog).toHaveAccessibleName("Delete 2 selected items?");
  await expect(dialog).toContainText("1 files and 1 folders");
  await cancel.click();
  await expect(page.locator('.file-row[aria-selected="true"]')).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator(".file-batch-toolbar")).toHaveCount(0);
  expect(writes).toEqual([]);

  await folder.hover();
  await folder.getByRole("button", { name: "Copy Documents" }).click();
  await expect(input).toHaveValue(".");
  await expect(submit).toBeDisabled();
  for (const invalid of ["/absolute", "../outside", "nested/../outside", "nested//path"]) {
    await input.fill(invalid);
    await expect(submit).toBeDisabled();
  }
  await input.fill("./backup/");
  await expect(dialog.locator(".file-transfer-route strong")).toHaveText("backup/Documents");
  await submit.click();
  await expect(submit).toBeEnabled();
  await expect(input).toHaveValue("./backup/");
  expect(writes).toEqual([{ storagePoolId: "pool-1", operation: "copy", sourcePath: "Documents", targetPath: "backup/Documents" }]);
  await input.fill("alternate");
  await submit.click();
  await expect(submit).toBeEnabled();
  expect(writes[1]).toEqual({ storagePoolId: "pool-1", operation: "copy", sourcePath: "Documents", targetPath: "alternate/Documents" });
  await cancel.click();
  await expect(dialog).toHaveCount(0);
});

test("the file shell and Docker do not load other management panels or browser HLS", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixtures(page);
  const requested = new Set<string>();
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    const match = /\/(\w+ManagementPanel|hls(?:_js|\.js))(?:\.tsx|(?:-[\w-]+)?\.js)$/.exec(path);
    if (match) requested.add(match[1]);
  });
  await page.goto("/#/app/files");
  await expect(page.locator(".file-browser")).toBeVisible();
  expect([...requested]).toEqual([]);
  await selectPanel(page, "Docker");
  await expect(page.locator(".docker-image-search input")).toBeVisible();
  expect([...requested]).toEqual(["DockerManagementPanel"]);
});

test("monitoring resyncs on sequence gaps and reconnects without accepting late events", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixtures(page);
  let queries = 0;
  await page.route("**/api/monitoring/overview", route => route.fulfill({ json: {
    status: "ready", enabled: true, sampledAt: stamp, latest: [], collectors: [],
    retention: { rawMs: 0, minuteMs: 0, hourMs: 0, maxDatabaseBytes: 0, databaseBytes: 0, writesPaused: false }
  } }));
  await page.route("**/api/monitoring/query", route => {
    queries++;
    const { start, end } = route.request().postDataJSON();
    return route.fulfill({ json: { start, end, series: [] } });
  });
  await page.goto("/#/app/files");
  await expect(page.locator(".file-browser")).toBeVisible();
  await page.evaluate(() => {
    const source = window.EventSource.prototype;
    const listen = source.addEventListener;
    const streams = new Set<EventSource>();
    Object.defineProperty(source, "addEventListener", {
      configurable: true,
      value(this: EventSource, type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
        if (this.url === "/api/monitoring/events") streams.add(this);
        EventTarget.prototype.addEventListener.call(this, type, listener, options);
      }
    });
    const closed = new Set<EventSource>();
    const close = source.close;
    source.close = function () { closed.add(this); close.call(this); };
    window.addEventListener("test:monitor", event => {
      const { action, sequence } = (event as CustomEvent).detail;
      const stream = [...streams].at(-1)!;
      if (action === "open") stream.onopen?.(new Event("open"));
      if (action === "sample") stream.dispatchEvent(new MessageEvent("monitoring.samples", {
        data: JSON.stringify({ protocolVersion: 1, type: "samples", source: "monitor", sequence,
          samples: [], collectors: [], sampledAt: new Date().toISOString(), status: "degraded" })
      }));
      if (action === "visible" || action === "hidden") {
        Object.defineProperty(document, "visibilityState", { value: action, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }
      if (action === "restore") {
        Object.defineProperty(source, "addEventListener", { configurable: true, value: listen });
        source.close = close;
      }
      document.body.dataset.liveStreams = String([...streams].filter(item => !closed.has(item)).length);
    });
  });
  const send = (action: string, sequence?: number) => page.evaluate(detail => {
    window.dispatchEvent(new CustomEvent("test:monitor", { detail }));
    return document.body.dataset.liveStreams;
  }, { action, sequence });
  await selectPanel(page, "Monitoring");
  const status = page.locator(".monitoring-live-status");
  await expect(status).toHaveAttribute("data-state", "ready");
  const initial = queries;
  expect(await send("open")).toBe("1");
  await send("sample", 8);
  await expect(status).toHaveAttribute("data-state", "warning");
  await send("sample", 10);
  await expect(status).toHaveAttribute("data-state", "ready");
  expect(queries).toBe(initial + 1);
  expect(await send("hidden")).toBe("0");
  await send("sample", 11);
  await expect(status).toHaveAttribute("data-state", "ready");
  expect(await send("visible")).toBe("1");
  await send("open");
  await expect.poll(() => queries).toBe(initial + 2);
  await selectPanel(page, "Files");
  await expect(page.locator(".file-browser")).toBeVisible();
  expect(await send("restore")).toBe("0");
});
