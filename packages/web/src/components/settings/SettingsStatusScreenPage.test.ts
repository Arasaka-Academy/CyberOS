/**
 * [INPUT]: Representative status screen settings and host snapshot values.
 * [OUTPUT]: Verifies the settings editor renders the configured preview metrics.
 * [POS]: Status screen settings page rendering regression test.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../../i18n/index.js";
import { SettingsStatusScreenPage, toggleStatusScreenWidget } from "./SettingsStatusScreenPage.js";
import type { StatusScreenSettings, StatusScreenSnapshot } from "../../api.js";

const settings: StatusScreenSettings = {
  enabled: true,
  bus: "/dev/i2c-0",
  address: 0x3c,
  rotation: 0,
  brightness: 127,
  refreshIntervalMs: 2000,
  pages: [{
    id: "overview",
    title: "Overview",
    durationSeconds: 8,
    widgets: [
      { id: "network", type: "network-addresses", enabled: true },
      { id: "disks", type: "disks", enabled: true },
      { id: "pools", type: "storage-pools", enabled: true },
      { id: "cpu", type: "cpu", enabled: true },
      { id: "memory", type: "memory", enabled: true }
    ]
  }],
  updatedAt: "2026-12-24T00:00:00.000Z"
};

const snapshot: StatusScreenSnapshot = {
  collectedAt: "2026-12-24T00:00:00.000Z",
  hostname: "cyber-test",
  uptimeSeconds: 3_600,
  cpuUsagePercent: 42.5,
  memory: { totalBytes: 16 * 1024 ** 3, usedBytes: 8 * 1024 ** 3, usedPercent: 50 },
  network: {
    interfaces: [{
      id: "eth0",
      name: "eth0",
      state: "connected",
      addresses: [{ family: "inet", address: "192.0.2.10", prefixLength: 24, cidr: "192.0.2.10/24", scope: null, label: null }],
      rxBytes: 100,
      txBytes: 200,
      rxBytesPerSecond: 10,
      txBytesPerSecond: 20
    }]
  },
  disks: [{ id: "disk-1", name: "sda", model: "Test Disk", sizeBytes: 1_000_000, status: "healthy", smart: "passed" }],
  pools: [{ id: "pool-1", name: "Pool 1", status: "ready", totalBytes: 10_000, usedBytes: 4_000, availableBytes: 6_000, usedPercent: 40 }],
  issues: []
};

describe("SettingsStatusScreenPage", () => {
  beforeAll(async () => {
    await initI18n();
  });

  it("renders a live 128px-class preview with host metrics", () => {
    const html = renderToStaticMarkup(createElement(SettingsStatusScreenPage, {
      settings,
      snapshot,
      locale: "en",
      loading: false,
      saving: false,
      onChange: vi.fn(),
      onSubmit: vi.fn()
    }));
    expect(html).toContain("cyber-test");
    expect(html).toContain("192.0.2.10");
    expect(html).toContain("sda");
    expect(html).toContain("Pool 1");
    expect(html).toContain("43%");
    expect(html).toContain("50%");
    expect(html).toContain('class="status-screen-preview"');
    expect(html).toContain('data-rotation="0"');
  });

  it("enables a widget when it is first added to a page", () => {
    const page = settings.pages[0]!;
    const next = toggleStatusScreenWidget({ ...page, widgets: [] }, "cpu");
    expect(next.widgets).toEqual([{ id: "overview-cpu", type: "cpu", enabled: true }]);
  });

  it("toggles an existing widget without changing its identity", () => {
    const page = settings.pages[0]!;
    const next = toggleStatusScreenWidget(page, "cpu");
    expect(next.widgets.find((widget) => widget.type === "cpu")).toEqual({ id: "cpu", type: "cpu", enabled: false });
  });
});
