/**
 * [INPUT]: 依赖 React 流式渲染、国际化和设置页面组合。
 * [OUTPUT]: 验证导航分组、领域页签和局部读取故障。
 * [POS]: 设置弹窗与内容组合的渲染契约测试。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createElement, type ComponentProps } from "react";
import { renderToReadableStream } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  defaultToolPolicyForm,
  dockerSettingsToForm,
  modelSettingsToForm,
  vmSettingsToForm,
  SETTINGS_SECTIONS
} from "../../config/settings.js";
import type { SystemInfo } from "../../api.js";
import { i18n, initI18n } from "../../i18n/index.js";
import { SettingsModal } from "./SettingsModal.js";
import { SettingsResourceStore } from "../../lib/settings-resources.js";
import { SETTINGS_PAGES } from "./settings-pages.js";

beforeAll(async () => {
  await initI18n();
  await i18n.changeLanguage("en");
});

describe("SettingsModal", () => {
  it("maps every section to a view and keeps local preferences immediately available", () => {
    expect(Object.keys(SETTINGS_PAGES).sort()).toEqual(SETTINGS_SECTIONS.map(s => s.id).sort());
    expect(SETTINGS_SECTIONS.filter(s => SETTINGS_PAGES[s.id].local).map(s => s.id)).toEqual(["appearance", "files"]);
  });

  it("holds back an unready form, then shows only its own error and retry action", async () => {
    const resourceStates = new SettingsResourceStore(String).getSnapshot();
    const loading = await renderSettings({ activeSection: "docker", resourceStates });
    expect(loading).toContain('aria-busy="true"');
    expect(loading).not.toContain("Enable Docker management");
    const failed = await renderSettings({
      activeSection: "docker",
      resourceStates: {
        ...resourceStates,
        docker: { status: "error", error: "Docker offline" },
        vm: { status: "error", error: "VM offline" }
      }
    });
    expect(failed).toContain('data-settings-resource="docker"');
    expect(failed).toContain("Docker offline");
    expect(failed).toContain("Retry");
    expect(failed).not.toContain("VM offline");
    expect(failed).not.toContain("Enable Docker management");
  });

  it("renders six ordered task-oriented groups", async () => {
    const html = await renderSettings();
    const navigation = html.match(/<nav class="settings-nav">[\s\S]*?<\/nav>/u)?.[0] ?? "";
    const groups = [...navigation.matchAll(/<section><h3>([^<]+)<\/h3>([\s\S]*?)<\/section>/gu)].map((match) => ({
      title: match[1]!.replaceAll("&amp;", "&"),
      count: [...match[2]!.matchAll(/<button/gu)].length
    }));
    expect(groups).toEqual([
      { title: "General", count: 5 },
      { title: "Network & Connections", count: 4 },
      { title: "Files & Data", count: 4 },
      { title: "Media & Downloads", count: 5 },
      { title: "AI & Voice", count: 5 },
      { title: "System & Maintenance", count: 6 }
    ]);
  });

  it("renders a title-only navigation and a header without persistent status labels", async () => {
    const html = await renderSettings();
    const header = html.match(/<header\b[^>]*class="[^"]*\bsettings-content-header\b[^"]*"[^>]*>[\s\S]*?<\/header>/u)?.[0] ?? "";
    const navigation = html.match(/<nav class="settings-nav">[\s\S]*?<\/nav>/u)?.[0] ?? "";

    expect(header).toContain("Overview");
    expect(header).not.toContain("Configured");
    expect(header).not.toContain("Secrets masked");
    expect(html).not.toContain("settings-header-meta");
    expect(navigation).not.toContain("<small");
    expect(navigation).not.toContain("Security");
    expect(navigation.match(/<button/gu)).toHaveLength(SETTINGS_SECTIONS.length);
  });

  it("separates Pi Agent, MCP, and Skills in the AI navigation", async () => {
    const html = await renderSettings({
      activeSection: "pi-agent"
    });

    expect(html.indexOf("Model Providers")).toBeLessThan(html.indexOf("Pi Agent"));
    expect(html.indexOf("Pi Agent")).toBeLessThan(html.indexOf(">MCP<"));
    expect(html.indexOf(">MCP<")).toBeLessThan(html.indexOf(">Skills<"));
    expect(html).not.toContain("Agent MCP");
  });

  it("keeps language preferences without rendering a theme selector", async () => {
    const html = await renderSettings({ activeSection: "appearance" });

    expect(html).toContain("Interface language");
    expect(html).toContain('id="language-select"');
    expect(html).not.toContain('id="theme-select"');
    expect(html).not.toContain("Interface theme");
  });

  it("renders Docker enablement as a switch instead of a native checkbox control", async () => {
    const html = await renderSettings({
      activeSection: "docker",
      data: { dockerSettingsForm: { ...dockerSettingsToForm(null), enabled: true } }
    });

    expect(html).toContain("Enable Docker management");
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/u);
    expect(html).toContain("hud-switch-track");
  });

  it("renders virtual machine enablement in its own settings section", async () => {
    const html = await renderSettings({
      activeSection: "virtual-machines",
      data: { vmSettingsForm: { ...vmSettingsToForm(null), enabled: true } }
    });

    expect(html).toContain("Enable virtual machine management");
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/u);
    expect(html).toContain("QEMU, KVM, and libvirt");
  });

  it("includes sharing in the files and data settings navigation", async () => {
    const html = await renderSettings({ activeSection: "shares" });

    expect(html).toContain("Global publishing state and credentials");
    expect(html).toContain("Shares");
  });

  it("moves hardware and runtime details into Overview without the Advanced section", async () => {
    const html = await renderSettings({
      data: { systemInfo: systemInfoFixture() }
    });

    expect(SETTINGS_SECTIONS.map((section) => section.id)).not.toContain("advanced");
    expect(html).not.toContain("Storage pool namespace");
    expect(html).not.toContain("Needs attention");
    expect(html).not.toContain(">Advanced<");
    expect(html).toContain("CPU model");
    expect(html).toContain("Cortex-A76");
    expect(html).toContain("arm64 / aarch64");
    expect(html).toContain("Physical memory");
    expect(html).toContain("Service");
    expect(html).toContain("Process");
    expect(html).toContain("Paths");
    expect(html).toContain("127.0.0.1:3010");
    expect(html).toContain("/cyberos/state/cyberos.sqlite");
  });

  it("keeps partial storage-read failures local without hiding the ready overview", async () => {
    const info = systemInfoFixture();
    info.storage.volumes.push({
      id: "pool-1", label: "Data pool", kind: "storage-pool", path: "/cyberos/data/pool-1", status: "error",
      blockSizeBytes: null, totalBytes: null, freeBytes: null, availableBytes: null, usedBytes: null,
      usedPercent: null, storagePoolId: "pool-1", error: "Storage mount unavailable"
    });
    const html = await renderSettings({ data: { systemInfo: info } });
    expect(html).toContain("Data pool: Storage mount unavailable");
    expect(html).toContain('role="alert"');
    expect(html).toContain("Refresh");
    expect(html).toContain("Cortex-A76");
  });
});

function systemInfoFixture(): SystemInfo {
  return {
    collectedAt: "2026-10-29T00:00:00.000Z",
    identity: {
      hostname: "cybermachine",
      adminDisplayName: "Admin",
      authMode: "local-only",
      timezone: "Asia/Shanghai"
    },
    operatingSystem: {
      type: "Linux",
      platform: "linux",
      release: "6.12.0",
      version: "Debian GNU/Linux 13",
      arch: "arm64",
      machine: "aarch64",
      endianness: "LE",
      uptimeSeconds: 86_400,
      loadAverage: [0.2, 0.3, 0.4],
      availableParallelism: 4
    },
    hardware: {
      cpuModel: "Cortex-A76",
      cpuSpeedMHz: 2_400,
      cpuThreads: 4,
      cpus: [],
      memory: {
        totalBytes: 8 * 1024 * 1024 * 1024,
        freeBytes: 3 * 1024 * 1024 * 1024,
        usedBytes: 5 * 1024 * 1024 * 1024,
        usedPercent: 62.5
      }
    },
    storage: { volumes: [] },
    network: { interfaces: [] },
    runtime: {
      nodeVersion: "v22.12.0",
      versions: {},
      pid: 1024,
      uptimeSeconds: 3_600,
      cwd: "/usr/lib/cyberos",
      execPath: "/usr/bin/node",
      memory: {
        rssBytes: 256 * 1024 * 1024,
        heapTotalBytes: 128 * 1024 * 1024,
        heapUsedBytes: 64 * 1024 * 1024,
        externalBytes: 0,
        arrayBuffersBytes: 0
      }
    },
    cyberos: {
      rootDir: "/cyberos",
      stateDir: "/cyberos/state",
      dataRoot: "/cyberos/data",
      appsRoot: "/cyberos/apps",
      isoRoot: "/cyberos/data/iso",
      vmRoot: "/cyberos/data/vm",
      backupRoot: "/cyberos/state/backup",
      databasePath: "/cyberos/state/cyberos.sqlite",
      apiHost: "127.0.0.1",
      apiPort: 3010,
      allowedOriginCount: 1,
      workerPollMs: 1_000,
      dockerEnabled: true,
      photos: {
        dataDir: "/cyberos/state/photos",
        maxFileSizeBytes: 1024,
        thumbnailSizePx: 512,
        previewMaxEdgePx: 2048,
        supportedExtensions: ["jpg"]
      }
    }
  };
}

type ModalProps = ComponentProps<typeof SettingsModal>;

async function renderSettings({
  data, ...overrides
}: Partial<Omit<ModalProps, "data">> & { data?: Partial<ModalProps["data"]> } = {}): Promise<string> {
  const resourceStates = new SettingsResourceStore(String).getSnapshot();
  for (const state of Object.values(resourceStates)) state.status = "ready";
  const props: ModalProps = {
    activeSection: "overview",
    activeSessionId: "",
    resourceStates,
    saveError: null,
    saving: false,
    storagePools: [],
    locale: "en",
    data: {
      modelSettingsForm: modelSettingsToForm(null),
      dockerSettingsForm: dockerSettingsToForm(null),
      vmSettingsForm: vmSettingsToForm(null),
      toolPolicyForm: defaultToolPolicyForm(),
      setModelSettingsForm: vi.fn(),
      setDockerSettingsForm: vi.fn(),
      setVmSettingsForm: vi.fn(),
      setToolPolicyForm: vi.fn(),
      setStatusScreenSettings: vi.fn(),
      modelSettings: null,
      downloadSettings: null,
      indexerSettings: null,
      indexerStatus: null,
      photoSettings: null,
      photoStatus: null,
      photoProcessingSettings: null,
      statusScreenSettings: null,
      statusScreenSnapshot: null,
      systemInfo: null,
      buildInfo: null,
      settingsNetwork: null,
      settingsBluetooth: null,
      ...data
    },
    actions: {
      saveSettings: vi.fn(),
      changeDownloadSettings: vi.fn(),
      changeIndexerSettings: vi.fn(),
      reindexRoot: vi.fn(),
      changePhotoLibrarySettings: vi.fn(),
      changePhotoProcessingSettings: vi.fn(),
      handleCurrentSettingsWifiStatus: vi.fn(),
      handleCurrentSettingsBluetoothStatus: vi.fn(),
      refreshSettingsNetwork: vi.fn(),
      notifySettingsSuccess: vi.fn(),
      notifySettingsError: vi.fn()
    },
    preferences: {
      languagePreference: "system",
      previewFileSizeLimitBytes: 10 * 1024 * 1024,
      changeLanguagePreference: vi.fn(),
      changePreviewFileSizeLimit: vi.fn()
    },
    onRequestCreateFolder: vi.fn(),
    onRequestSystemPower: vi.fn(),
    onOpenVoiceSession: vi.fn(),
    onClose: vi.fn(),
    onSectionChange: vi.fn(),
    onSectionVisible: vi.fn(),
    onResourceRetry: vi.fn(),
    ...overrides
  };
  const stream = await renderToReadableStream(createElement(SettingsModal, props));
  await stream.allReady;
  return new Response(stream).text();
}
