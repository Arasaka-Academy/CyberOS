/**
 * [INPUT]: 管理面板分类、容器与虚拟机状态。
 * [OUTPUT]: 验证管理面板分发、状态展示和可用操作。
 * [POS]: 工作区管理面板的渲染回归。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createElement } from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { DockerContainer, DockerContainerDetails, DockerOperation, VmSummary } from "../../api.js";
import { i18n, initI18n } from "../../i18n/index.js";
import { DockerComposeAppDialog } from "./DockerComposeAppDialog.js";
import { DockerContainerStatusIndicator } from "./DockerInventory.js";
import { DockerContainerDetailsDialog } from "./DockerContainerDetails.js";
import { VmInstanceActions, VmInstanceDetailsDialog } from "./VmInstanceDetails.js";
import { WorkspacePanelHost } from "./WorkspacePanelHost.js";
import { approvedConsoleOperation } from "./useDockerManagement.js";
import { appendPressureSample } from "./docker-presentation.js";

beforeAll(async () => {
  await initI18n();
  await i18n.changeLanguage("en");
});

describe("management panel routes", () => {
  it.each(["docker", "virtualMachines", "network", "storage", "shares"] as const)("opens the %s dashboard in its initial loading state", async (panel) => {
    const host = createElement(WorkspacePanelHost, {
      panels: {
        activePanel: panel, storagePools: [], selectedStoragePoolId: "", dockerOperations: [], vmOperations: [], locale: "en",
        storageSummaryLoading: false, photoLibrarySettingsUpdatedAt: null, onSelectStoragePool: vi.fn(),
        onOpenDownloadedDirectory: vi.fn(), onOpenPhotoSettings: vi.fn(), onWorkQueuesChanged: vi.fn(),
        onNotifyError: vi.fn(), onNotifySuccess: vi.fn(), onNotifyWarning: vi.fn(), onOpenDeviceSettings: vi.fn()
      },
      keepTerminal: false, visible: true, onSelect: vi.fn(), children: null
    });
    const stream = await renderToReadableStream(host);
    await stream.allReady;
    await stream.cancel();
    // The streamed response can contain both the Suspense fallback and the dashboard.
    const html = renderToStaticMarkup(host);
    expect(html).toContain(`<h2>${i18n.t(`workspace.management.${panel}.title`)}</h2>`);
    expect(html).toMatch(/class="management-dashboard-container"[^>]*aria-busy="true"/u);
    expect(html).not.toContain("data-panel-loading");
  });
});

describe("Docker pressure samples", () => {
  it("coalesces rapid refreshes and keeps the most recent 36 samples", () => {
    const samples = Array.from({ length: 36 }, (_, i) => ({ timestamp: i * 1000, cpu: i, memory: null }));
    const rapid = { timestamp: 35_999, cpu: 51, memory: null };
    const later = { timestamp: 36_000, cpu: 52, memory: null };
    expect(appendPressureSample(samples, rapid)).toEqual([...samples.slice(0, -1), rapid]);
    expect(appendPressureSample(samples, later)).toEqual([...samples.slice(1), later]);
  });
});

const runningDetails: DockerContainerDetails = {
  id: "container-1",
  shortId: "container",
  name: "rustfs",
  image: "rustfs/rustfs:latest",
  imageId: "sha256:rustfs",
  state: "running",
  status: "Up 10 minutes",
  ports: ["9000/tcp"],
  composeProject: null,
  composeService: null,
  cpuPercent: 1.2,
  memoryUsageBytes: 32 * 1024 ** 2,
  memoryLimitBytes: 512 * 1024 ** 2,
  memoryPercent: 6.25,
  createdAt: "2026-09-17T12:00:00.000Z",
  command: "rustfs /data",
  entrypoint: [],
  environment: [],
  mounts: [],
  networks: ["bridge"],
  restartPolicy: "unless-stopped",
  hostname: "rustfs",
  workingDir: "/",
  labels: {}
};

describe("Docker console approval", () => {
  it("only reuses an approved console request for the current container", () => {
    const approved: DockerOperation = {
      id: "console-1", action: "console", targetType: "console", targetId: runningDetails.id,
      status: "approved", metadata: {}, createdAt: "2026-09-17T12:30:00Z", updatedAt: "2026-09-17T12:30:00Z"
    };
    const unrelated: DockerOperation[] = [
      { ...approved, status: "proposed" },
      { ...approved, status: "applied" },
      { ...approved, action: "restart", targetType: "container" },
      { ...approved, targetId: "other-container" }
    ];
    expect(approvedConsoleOperation(runningDetails, unrelated)).toBeNull();
    expect(approvedConsoleOperation(runningDetails, [...unrelated, approved])).toBe(approved);
  });
});

describe("DockerContainerStatusIndicator", () => {
  it.each([
    ["running", "Up 9 days (healthy)", "ready"],
    ["running", "Up 2 minutes (unhealthy)", "offline"],
    ["paused", "Paused", "warning"],
    ["exited", "Exited (255) 9 days ago", "offline"],
    ["unknown", "Unknown", "neutral"]
  ])("renders the complete %s status as an accessible icon tooltip", (state, status, tone) => {
    const html = renderToStaticMarkup(createElement(DockerContainerStatusIndicator, { state, status }));

    expect(html).toContain(`data-state="${tone}"`);
    expect(html).toContain(`aria-label="${status}"`);
    expect(html).toContain('role="tooltip"');
    expect(html).toContain(`>${status}</span>`);
  });
});

describe("DockerContainerDetailsDialog", () => {
  it("uses the latest summary state for status and lifecycle actions", () => {
    const stoppedSummary: DockerContainer = {
      ...runningDetails,
      state: "exited",
      status: "Exited (0) 1 minute ago",
      cpuPercent: null,
      memoryUsageBytes: null,
      memoryLimitBytes: null,
      memoryPercent: null
    };
    const html = renderToStaticMarkup(createElement(DockerContainerDetailsDialog, {
      state: {
        container: stoppedSummary,
        details: runningDetails,
        loading: false,
        error: null
      },
      locale: "en",
      canUseDocker: true,
      pendingAction: null,
      consoleApproved: false,
      onClose: vi.fn(),
      onAction: vi.fn(),
      onLogs: vi.fn(),
      onConsole: vi.fn()
    }));

    expect(html).toContain("Exited (0) 1 minute ago");
    expect(html).toContain('data-tooltip="Start"');
    expect(html).not.toContain('data-tooltip="Stop"');
    expect(html).toContain("rustfs /data");
  });
});

describe("DockerComposeAppDialog", () => {
  it("renders the managed path and complete create actions", () => {
    const html = renderToStaticMarkup(createElement(DockerComposeAppDialog, {
      app: null,
      engineReady: true,
      canDeploy: true,
      onClose: vi.fn(),
      onRefresh: vi.fn(),
      onRequestDeploy: vi.fn(),
      onNotifySuccess: vi.fn()
    }));

    expect(html).toContain("Create Compose App");
    expect(html).toContain("/cyberos/apps/...");
    expect(html).toContain("Validate");
    expect(html).toContain("Save and deploy");
  });
});

describe("VmInstanceDetailsDialog", () => {
  it("renders instance identity, resources, attachments, and running actions", () => {
    const vm: VmSummary["instances"][number] = {
      id: "guest-id",
      name: "arch-linux",
      state: "running",
      uuid: "6bf3ae63-a248-4a98-8c30-479e75d06c82",
      vcpu: 4,
      memoryBytes: 4 * 1024 ** 3,
      maxMemoryBytes: 8 * 1024 ** 3,
      os: "Arch Linux",
      disks: [{ source: "/cyberos/vm/arch-linux.qcow2", capacityBytes: 20 * 1024 ** 3 }],
      networks: [{ name: "vnet7", source: "default", mac: "52:54:00:12:34:56" }]
    };
    const html = renderToStaticMarkup(createElement(VmInstanceDetailsDialog, {
      vm,
      hostArchitecture: "arm64",
      locale: "en",
      canMutate: true,
      canConsole: true,
      pendingAction: null,
      onClose: vi.fn(),
      onRequest: vi.fn(),
      onRequestConsole: vi.fn()
    }));

    expect(html).toContain("arch-linux");
    expect(html).toContain("6bf3ae63-a248-4a98-8c30-479e75d06c82");
    expect(html).toContain("Arch Linux");
    expect(html).toContain("arm64");
    expect(html).toContain("/cyberos/vm/arch-linux.qcow2");
    expect(html).toContain("52:54:00:12:34:56");
    expect(html).toContain("20.0 GB");
    expect(html).toContain("VM actions run immediately");
    expect(html).not.toContain("approval");
    expect(html).toContain('data-tooltip="Stop"');
    expect(html).toContain('data-tooltip="Console"');
    expect(html).toContain('data-tooltip="Remove"');
  });
});

describe("VmInstanceActions", () => {
  const vm: VmSummary["instances"][number] = {
    id: "guest-id",
    name: "guest",
    state: "running",
    uuid: "guest-id",
    vcpu: 2,
    memoryBytes: 1024,
    maxMemoryBytes: 2048,
    os: null,
    disks: [],
    networks: []
  };
  const props = {
    canMutate: true,
    canConsole: true,
    pendingAction: null,
    onRequest: vi.fn(),
    onRequestConsole: vi.fn()
  };

  it("shows the complete running lifecycle without invalid start or resume actions", () => {
    const html = renderToStaticMarkup(createElement(VmInstanceActions, { ...props, vm }));

    expect(html).toContain('data-tooltip="Stop"');
    expect(html).toContain('data-tooltip="Pause"');
    expect(html).toContain('data-tooltip="Force stop"');
    expect(html).toContain('data-tooltip="Restart"');
    expect(html).toContain('data-tooltip="Hard reset"');
    expect(html).toContain('data-tooltip="Snapshot"');
    expect(html).toContain('data-tooltip="Console"');
    expect(html).not.toContain('data-tooltip="Start"');
    expect(html).not.toContain('data-tooltip="Resume"');
  });

  it("resumes paused guests and limits stopped guests to valid actions", () => {
    const paused = renderToStaticMarkup(createElement(VmInstanceActions, { ...props, vm: { ...vm, state: "paused" } }));
    const stopped = renderToStaticMarkup(createElement(VmInstanceActions, { ...props, vm: { ...vm, state: "shutoff" } }));

    expect(paused).toContain('data-tooltip="Resume"');
    expect(paused).not.toContain('data-tooltip="Start"');
    expect(paused).not.toContain('data-tooltip="Restart"');
    expect(stopped).toContain('data-tooltip="Start"');
    expect(stopped).toContain('data-tooltip="Remove"');
    expect(stopped).not.toContain('data-tooltip="Console"');
    expect(stopped).not.toContain('data-tooltip="Snapshot"');
  });
});
