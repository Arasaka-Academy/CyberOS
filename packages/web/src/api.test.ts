/**
 * [INPUT]: 依赖 Web 请求接口与模拟浏览器传输。
 * [OUTPUT]: 验证通知读写、文件预览、审批、上传、终端、下载、取消和错误传播契约。
 * [POS]: 通过 Web API 兼容入口验证跨领域请求行为。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "./api.js";

const terminalState: api.TerminalTabState = {
  initialized: true,
  tabs: [],
  activeTabId: null,
  maxSessions: 4
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public API request contracts", () => {
  it("keeps the same encoded pool and path for search, inline content, downloads and video", async () => {
    const path = "a +b/#1";
    const query = "storagePoolId=pool%261&path=a+%2Bb%2F%231";
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ files: [], git: null }));
    vi.stubGlobal("fetch", fetchMock);

    await api.searchFiles("pool&1", path, "c+d");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/search?${query}&q=c%2Bd`);
    expect(api.getFileBlobUrl("pool&1", path)).toBe(`/api/files/blob?${query}`);
    expect(api.getFileDownloadUrl("pool&1", path)).toBe(`/api/files/blob?${query}&download=1`);
    expect(api.getFileVideoUrl("pool&1", path)).toBe(`/api/files/video?${query}`);
  });

  it("unwraps file metadata but returns the text preview directly, with encoded paths and byte limits", async () => {
    const path = "资料/a +b#.txt";
    const meta = { path, name: "a +b#.txt", kind: "file", previewKind: "text" };
    const preview = { path, content: "sample", truncated: false, maxBytes: 65536 };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ meta }))
      .mockResolvedValueOnce(jsonResponse(preview))
      .mockResolvedValueOnce(jsonResponse({ ...preview, maxBytes: 4, truncated: true, content: "samp" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.getFileMeta("pool&1", path)).resolves.toEqual(meta);
    await expect(api.getTextPreview("pool&1", path)).resolves.toEqual(preview);
    await expect(api.getTextPreview("pool&1", path, 4)).resolves.toMatchObject({ truncated: true, content: "samp" });
    const query = "storagePoolId=pool%261&path=%E8%B5%84%E6%96%99%2Fa+%2Bb%23.txt";
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `/api/files/meta?${query}`,
      `/api/files/text?${query}&maxBytes=65536`,
      `/api/files/text?${query}&maxBytes=4`
    ]);
  });

  it("forwards the original storage request signal and propagates cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = vi.fn().mockRejectedValue(controller.signal.reason);
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.getIscsiSummary(controller.signal)).rejects.toBe(controller.signal.reason);
    expect(fetchMock.mock.calls[0]?.[1].signal).toBe(controller.signal);
  });

  it("returns only storage pools for status and the full indexer overview for diagnostics", async () => {
    const overview = { storagePools: [{ storagePoolId: "a/b" }], status: "ready" };
    const fetchMock = vi.fn().mockImplementation(() => jsonResponse(overview));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api.getIndexerStatus("a/b")).resolves.toEqual(overview.storagePools);
    await expect(api.getIndexerOverview()).resolves.toEqual(overview);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/indexer/status?storagePoolId=a%2Fb",
      "/api/indexer/status"
    ]);
  });

  it("keeps notification server codes and uses the status text for non-JSON errors", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Unavailable", code: "NOT_READY" }), { status: 503 }))
      .mockResolvedValueOnce(new Response("proxy error", { status: 502, statusText: "Bad Gateway" })));
    await expect(api.getNotificationsSummary()).rejects.toMatchObject({ message: "Unavailable", statusCode: 503, code: "NOT_READY" });
    await expect(api.getNotificationsSummary()).rejects.toMatchObject({ message: "Bad Gateway", statusCode: 502 });
  });

  it("shares concurrent notification summaries, then allows fresh reads and retries", async () => {
    let resolveResponse!: (response: Response) => void;
    const firstResponse = new Promise<Response>(resolve => { resolveResponse = resolve; });
    const summary = { unreadCount: 0, operations: 0, alerts: 0, bluetoothTransfers: 0 };
    const fetchMock = vi.fn()
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValueOnce(jsonResponse(summary))
      .mockRejectedValueOnce(new Error("temporary summary failure"))
      .mockResolvedValueOnce(jsonResponse(summary));
    vi.stubGlobal("fetch", fetchMock);

    const first = api.getNotificationsSummary();
    const second = api.getNotificationsSummary();
    expect(fetchMock).toHaveBeenCalledOnce();
    resolveResponse(jsonResponse(summary));
    await expect(Promise.all([first, second])).resolves.toEqual([summary, summary]);

    await expect(api.getNotificationsSummary()).resolves.toEqual(summary);
    await expect(api.getNotificationsSummary()).rejects.toThrow("temporary summary failure");
    await expect(api.getNotificationsSummary()).resolves.toEqual(summary);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/notifications/summary",
      "/api/notifications/summary",
      "/api/notifications/summary",
      "/api/notifications/summary"
    ]);
  });

  it("shares concurrent monitoring incident reads by query, then allows fresh reads and retries", async () => {
    let resolveResponse!: (response: Response) => void;
    const firstResponse = new Promise<Response>(resolve => { resolveResponse = resolve; });
    const fetchMock = vi.fn()
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValueOnce(jsonResponse({ incidents: [] }))
      .mockRejectedValueOnce(new Error("temporary incident failure"))
      .mockResolvedValueOnce(jsonResponse({ incidents: [] }))
      .mockResolvedValueOnce(jsonResponse({ incidents: [] }));
    vi.stubGlobal("fetch", fetchMock);

    const first = api.getMonitoringAlertIncidents(undefined, true);
    const second = api.getMonitoringAlertIncidents(undefined, true);
    expect(fetchMock).toHaveBeenCalledOnce();
    resolveResponse(jsonResponse({ incidents: [] }));
    await expect(Promise.all([first, second])).resolves.toEqual([[], []]);

    await expect(api.getMonitoringAlertIncidents(undefined, true)).resolves.toEqual([]);
    await expect(api.getMonitoringAlertIncidents(undefined, true)).rejects.toThrow("temporary incident failure");
    await expect(api.getMonitoringAlertIncidents(undefined, true)).resolves.toEqual([]);
    await expect(api.getMonitoringAlertIncidents("firing", true)).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/monitoring/alerts/incidents?limit=200&groupHealth=true",
      "/api/monitoring/alerts/incidents?limit=200&groupHealth=true",
      "/api/monitoring/alerts/incidents?limit=200&groupHealth=true",
      "/api/monitoring/alerts/incidents?limit=200&groupHealth=true",
      "/api/monitoring/alerts/incidents?limit=200&status=firing&groupHealth=true"
    ]);
  });

  it("shares concurrent notification reads by limit, then allows fresh reads and retries", async () => {
    let resolveResponse!: (response: Response) => void;
    const firstResponse = new Promise<Response>(resolve => { resolveResponse = resolve; });
    const fetchMock = vi.fn()
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValueOnce(jsonResponse({ notifications: [], unreadCount: 0, bluetoothTransfers: [], bluetoothUnreadCount: 0 }))
      .mockRejectedValueOnce(new Error("temporary notification failure"))
      .mockResolvedValueOnce(jsonResponse({ notifications: [], unreadCount: 0, bluetoothTransfers: [], bluetoothUnreadCount: 0 }));
    vi.stubGlobal("fetch", fetchMock);

    const first = api.getNotifications();
    const second = api.getNotifications();
    expect(fetchMock).toHaveBeenCalledOnce();
    resolveResponse(jsonResponse({ notifications: [], unreadCount: 0, bluetoothTransfers: [], bluetoothUnreadCount: 0 }));
    await expect(Promise.all([first, second])).resolves.toHaveLength(2);

    await api.getNotifications();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await expect(api.getNotifications(50)).rejects.toThrow("temporary notification failure");
    await expect(api.getNotifications(50)).resolves.toEqual({ notifications: [], unreadCount: 0, bluetoothTransfers: [], bluetoothUnreadCount: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/notifications?limit=100",
      "/api/notifications?limit=100",
      "/api/notifications?limit=50",
      "/api/notifications?limit=50"
    ]);
  });

  it("keeps concurrent notification limits independent", async () => {
    const first = deferredResponse();
    const second = deferredResponse();
    const fetchMock = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    vi.stubGlobal("fetch", fetchMock);

    const hundred = api.getNotifications(100);
    const fifty = api.getNotifications(50);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/notifications?limit=100",
      "/api/notifications?limit=50"
    ]);
    first.resolve(jsonResponse({ notifications: [], unreadCount: 0, bluetoothTransfers: [], bluetoothUnreadCount: 0 }));
    second.resolve(jsonResponse({ notifications: [], unreadCount: 0, bluetoothTransfers: [], bluetoothUnreadCount: 0 }));
    await expect(Promise.all([hundred, fifty])).resolves.toHaveLength(2);
  });

  it.each([
    ["operation", () => api.markNotificationRead("n"), api.getNotifications],
    ["operations", api.markAllNotificationsRead, api.getNotifications],
    ["transfer", () => api.markBluetoothTransferRead("t"), api.getNotifications],
    ["transfers", api.markAllBluetoothTransfersRead, api.getNotifications],
    ["file batch creation", () => api.createFileBatch({ storagePoolId: "pool", operation: "trash", sourcePaths: ["a"] }), api.getNotifications],
    ["file batch cancellation", () => api.cancelFileBatch("batch"), api.getNotifications],
    ["alert", () => api.readMonitoringAlertIncident("a"), api.getMonitoringAlertIncidents],
    ["alerts", api.readAllMonitoringAlertIncidents, api.getMonitoringAlertIncidents],
    ["acknowledgement", () => api.acknowledgeMonitoringAlertIncident("a"), api.getMonitoringAlertIncidents]
  ] as const)("separates pending lists and summaries across a successful %s write", async (_name, write, read) => {
    const oldList = deferredResponse();
    const oldSummary = deferredResponse();
    const newList = deferredResponse();
    const newSummary = deferredResponse();
    const fetchMock = vi.fn()
      .mockReturnValueOnce(oldList.promise)
      .mockReturnValueOnce(oldSummary.promise)
      .mockResolvedValueOnce(jsonResponse({ updated: 1 }))
      .mockReturnValueOnce(newList.promise)
      .mockReturnValueOnce(newSummary.promise);
    vi.stubGlobal("fetch", fetchMock);
    const before = Promise.all([read(), api.getNotificationsSummary()]);
    await write();
    const after = Promise.all([read(), api.getNotificationsSummary()]);
    oldList.resolve(jsonResponse({ incidents: [{ id: "old" }], notifications: [{ id: "old" }] }));
    oldSummary.resolve(jsonResponse({ unreadCount: 1 }));
    await before;
    const concurrent = Promise.all([read(), api.getNotificationsSummary()]);
    newList.resolve(jsonResponse({ incidents: [], notifications: [] }));
    newSummary.resolve(jsonResponse({ unreadCount: 0 }));
    const [list, summary] = await after;
    expect(await concurrent).toEqual([list, summary]);
    expect(Array.isArray(list) ? list : list.notifications).toEqual([]);
    expect(summary.unreadCount).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("accepts an empty response for a revision-checked alert deletion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api.deleteMonitoringAlertRule("rule/1", 3)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith("/api/monitoring/alerts/rules/rule%2F1?expectedRevision=3", { method: "DELETE" });
  });

  it("keeps required input separate from approval decisions and preserves the revision", async () => {
    const fetchMock = vi.fn().mockImplementation(() => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const approval = { id: "request/1", sessionId: "s", revision: 7, interaction: "input_required" } as const;
    await api.decideCapabilityApproval(approval, "approved", { secretInput: { field: "fixture" } });
    await api.decideCapabilityApproval(approval, "rejected");
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method, JSON.parse(init.body)])).toEqual([
      ["/api/capability-approvals/request%2F1/input", "POST", { sessionId: "s", expectedRevision: 7, secretInput: { field: "fixture" } }],
      ["/api/capability-approvals/request%2F1/decision", "POST", { sessionId: "s", expectedRevision: 7, decision: "rejected", confirmed: false }]
    ]);
  });

  it("preserves Docker rollback details and rejects a successful update missing its result", async () => {
    const input = { content: "{}", expectedRevision: "v1", restart: true, confirmed: true };
    const result = { rollback: "succeeded", restarted: false };
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Restart failed", result }), { status: 503 }))
      .mockResolvedValueOnce(jsonResponse({})));
    const failed = api.updateDockerDaemonConfig(input);
    await expect(failed).rejects.toBeInstanceOf(api.DockerDaemonApiError);
    await expect(failed).rejects.toMatchObject({ message: "Restart failed", statusCode: 503, result });
    await expect(api.updateDockerDaemonConfig(input)).rejects.toMatchObject({ name: "DockerDaemonApiError", statusCode: 502 });
  });
});

describe("photo upload requests", () => {
  function request() {
    const xhr = {
      open: vi.fn(), setRequestHeader: vi.fn(), send: vi.fn(), abort: vi.fn(),
      responseType: "", status: 201, statusText: "", response: { path: "Photos/a.jpg", operation: {} },
      upload: { onprogress: null as null | ((event: { loaded: number; total: number; lengthComputable: boolean }) => void) },
      onload: null as null | (() => void), onerror: null as null | (() => void), onabort: null as null | (() => void)
    };
    vi.stubGlobal("XMLHttpRequest", vi.fn(function () { return xhr; }));
    return xhr;
  }

  it("reports real byte progress and waits for the server response", async () => {
    const xhr = request();
    const progress = vi.fn();
    const file = new File(["1234"], "a.jpg");
    let settled = false;
    const result = api.uploadPhoto(file, "Photos/旅行", progress).then((value) => { settled = true; return value; });
    expect(xhr.open).toHaveBeenCalledWith("PUT", "/api/photos/upload?name=a.jpg&directory=Photos%2F%E6%97%85%E8%A1%8C");
    expect(xhr.send).toHaveBeenCalledWith(file);
    expect(xhr.setRequestHeader).toHaveBeenCalledWith("Content-Type", "application/octet-stream");
    xhr.upload.onprogress?.({ loaded: 4, total: 4, lengthComputable: true });
    await Promise.resolve();
    expect(progress).toHaveBeenCalledWith({ loadedBytes: 4, totalBytes: 4, lengthComputable: true });
    expect(settled).toBe(false);
    xhr.onload?.();
    await expect(result).resolves.toEqual(xhr.response);
  });

  it("preserves server errors and rejects network failures", async () => {
    const xhr = request();
    const failed = api.uploadPhoto(new File(["x"], "a.jpg"));
    xhr.status = 409;
    xhr.response = { error: "Photo library is still scanning" } as unknown as typeof xhr.response;
    xhr.onload?.();
    await expect(failed).rejects.toThrow("Photo library is still scanning");
    const network = request();
    const disconnected = api.uploadPhoto(new File(["x"], "a.jpg"));
    network.onerror?.();
    await expect(disconnected).rejects.toThrow("Upload failed");
  });

  it("keeps file uploads on the same byte-progress transport and supports cancellation", async () => {
    const xhr = request();
    const file = new File(["1234"], "a.jpg");
    const onProgress = vi.fn();
    const controller = new AbortController();
    const uploading = api.uploadFile({ storagePoolId: "pool", path: "Photos/a.jpg", file, onProgress, signal: controller.signal });
    expect(xhr.open).toHaveBeenCalledWith("PUT", "/api/files/upload?storagePoolId=pool&path=Photos%2Fa.jpg");
    xhr.upload.onprogress?.({ loaded: 2, total: 4, lengthComputable: true });
    expect(onProgress).toHaveBeenCalledWith({ loadedBytes: 2, totalBytes: 4, lengthComputable: true });
    controller.abort();
    expect(xhr.abort).toHaveBeenCalledOnce();
    xhr.onabort?.();
    await expect(uploading).rejects.toMatchObject({ name: "AbortError" });
    const cancelled = request();
    await expect(api.uploadFile({ storagePoolId: "pool", path: "a.jpg", file, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(cancelled.send).not.toHaveBeenCalled();
  });
});

describe("terminal tab requests", () => {
  it("initializes tabs without declaring an empty JSON body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(terminalState));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.initializeTerminalTabs()).resolves.toEqual(terminalState);

    expect(fetchMock).toHaveBeenCalledWith("/api/terminal/tabs/initialize", { method: "POST" });
  });

  it("creates a tab without declaring an empty JSON body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(terminalState));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.createTerminalTab()).resolves.toEqual(terminalState);

    expect(fetchMock).toHaveBeenCalledWith("/api/terminal/tabs", { method: "POST" });
  });
});

describe("torrent download requests", () => {
  it("creates Magnet and uploaded torrent previews with the correct wire shapes", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ preview: torrentPreview }))
      .mockResolvedValueOnce(jsonResponse({ preview: { ...torrentPreview, sourceKind: "torrent" } }));
    vi.stubGlobal("fetch", fetchMock);
    const createMagnetPreview = Reflect.get(api, "createMagnetPreview") as unknown;
    const uploadTorrentPreview = Reflect.get(api, "uploadTorrentPreview") as unknown;

    expect(createMagnetPreview).toBeTypeOf("function");
    expect(uploadTorrentPreview).toBeTypeOf("function");
    if (typeof createMagnetPreview !== "function" || typeof uploadTorrentPreview !== "function") return;

    await createMagnetPreview("magnet:?xt=urn:btih:0123456789012345678901234567890123456789");
    const file = new File(["torrent"], "release.torrent", { type: "application/x-bittorrent" });
    await uploadTorrentPreview(file);

    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/downloads/torrent-previews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ magnet: "magnet:?xt=urn:btih:0123456789012345678901234567890123456789" })
    });
    const uploadRequest = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/downloads/torrent-previews");
    expect(uploadRequest.method).toBe("POST");
    expect(uploadRequest.headers).toBeUndefined();
    expect(uploadRequest.body).toBeInstanceOf(FormData);
    expect((uploadRequest.body as FormData).get("torrent")).toBe(file);
  });

  it("creates a selected-file torrent task with bounded seeding defaults", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ task: { id: "task-1" } }));
    vi.stubGlobal("fetch", fetchMock);
    const createTorrentDownload = Reflect.get(api, "createTorrentDownload") as unknown;

    expect(createTorrentDownload).toBeTypeOf("function");
    if (typeof createTorrentDownload !== "function") return;

    await createTorrentDownload({
      torrentPreviewId: "preview-1",
      selectedFileIndices: [0, 2],
      storagePoolId: "pool-1",
      targetDirectory: "Downloads",
      fileName: "release",
      seedRatioLimit: 1,
      seedTimeLimitSeconds: 7_200
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/downloads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        torrentPreviewId: "preview-1",
        selectedFileIndices: [0, 2],
        storagePoolId: "pool-1",
        targetDirectory: "Downloads",
        fileName: "release",
        seedRatioLimit: 1,
        seedTimeLimitSeconds: 7_200
      })
    });
  });
});

const torrentPreview = {
  id: "preview-1",
  sourceKind: "magnet",
  sourceUri: "magnet:?xt=urn:btih:0123456789012345678901234567890123456789",
  status: "queued",
  infoHash: null,
  name: null,
  totalBytes: null,
  fileCount: 0,
  isPrivate: false,
  error: null,
  workerId: null,
  leaseExpiresAt: null,
  createdAt: "2026-10-29T00:00:00.000Z",
  updatedAt: "2026-10-29T00:00:00.000Z",
  expiresAt: "2026-10-29T00:30:00.000Z",
  files: []
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" }
  });
}

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>(nextResolve => { resolve = nextResolve; });
  return { promise, resolve };
}
