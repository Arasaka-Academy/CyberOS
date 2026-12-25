import { afterEach, describe, expect, it, vi } from "vitest";
import { getSessions } from "../api.js";
import type { AppStatus } from "../config/status.js";
import { subscribeAgentSession } from "./agent-session-stream.js";

vi.mock("../api.js", () => ({ getSessions: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function openStream() {
  const source = Object.assign(new EventTarget(), {
    onopen: () => undefined,
    onerror: () => undefined,
    close: vi.fn()
  });
  const createSource = vi.fn(function () { return source; });
  vi.stubGlobal("EventSource", createSource);
  const statusRef: { current: AppStatus } = { current: "agent-running" };
  const callbacks = {
    statusRef,
    activeSessionIdRef: { current: "a" },
    onStatus: vi.fn((status: AppStatus) => { statusRef.current = status; }),
    onError: vi.fn(),
    onReconnect: vi.fn(),
    onEvent: vi.fn(),
    onNotificationEvent: vi.fn()
  };
  const close = subscribeAgentSession({ sessionId: "a", afterId: 5 }, callbacks);
  function emit(id: number, type: string, audience = "chat") {
    source.dispatchEvent(new MessageEvent(type, { data: JSON.stringify({ id, type, audience }) }));
  }
  return { ...callbacks, createSource, source, emit, close };
}

describe("Agent session event stream", () => {
  it("resumes at the snapshot cursor and routes each live event once", () => {
    const stream = openStream();
    expect(stream.createSource).toHaveBeenCalledWith("/api/sessions/a/events?after=5");
    stream.source.onopen();
    expect(getSessions).not.toHaveBeenCalled();
    stream.emit(5, "message_start");
    stream.emit(6, "message_update");
    stream.emit(6, "message_update");
    stream.emit(7, "approval.pending", "notification");
    expect(stream.onEvent).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 6 }));
    expect(stream.onNotificationEvent).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 7 }));
    stream.close();
    stream.emit(8, "message_end");
    expect(stream.onEvent).toHaveBeenCalledTimes(1);
    expect(stream.source.close).toHaveBeenCalledTimes(1);
  });

  it("restores the prior status on reconnect and hydrates only once", async () => {
    vi.mocked(getSessions).mockResolvedValue([]);
    const stream = openStream();
    stream.source.onerror();
    stream.source.onerror();
    expect(stream.statusRef.current).toBe("reconnecting");
    stream.source.onopen();
    stream.source.onopen();
    await Promise.resolve();
    expect(stream.statusRef.current).toBe("agent-running");
    expect(stream.onReconnect).toHaveBeenCalledExactlyOnceWith([]);
    stream.close();
  });

  it.each(["message", "disconnect", "switch", "close"])("discards reconnect data after %s", async (reason) => {
    vi.mocked(getSessions).mockResolvedValue([]);
    const stream = openStream();
    stream.source.onerror();
    stream.source.onopen();
    if (reason === "message") stream.emit(8, "job.completed");
    if (reason === "disconnect") stream.source.onerror();
    if (reason === "switch") stream.activeSessionIdRef.current = "b";
    if (reason === "close") stream.close();
    await Promise.resolve();
    expect(stream.onReconnect).not.toHaveBeenCalled();
    if (reason !== "close") stream.close();
  });

  it("ignores a stale reconnect error, then reports an active failure", async () => {
    vi.mocked(getSessions).mockRejectedValue(new Error("Session unavailable"));
    const stream = openStream();
    stream.source.onerror();
    stream.source.onopen();
    stream.emit(6, "approval.updated");
    stream.source.onerror();
    stream.source.onopen();
    await Promise.resolve();
    await Promise.resolve();
    expect(stream.onError).toHaveBeenCalledExactlyOnceWith("Session unavailable");
    expect(stream.statusRef.current).toBe("error");
    stream.close();
  });
});
