import { beforeEach, expect, it, vi } from "vitest";
import { attachBrowserVideo } from "./browser-video.js";

const engine = vi.hoisted(() => ({
  supported: vi.fn(() => true),
  loadSource: vi.fn(), attachMedia: vi.fn(), destroy: vi.fn(), on: vi.fn(),
}));
vi.mock("hls.js", () => ({
  default: class {
    static isSupported = engine.supported;
    static Events = { MANIFEST_PARSED: "manifest", ERROR: "error" };
    loadSource = engine.loadSource;
    attachMedia = engine.attachMedia;
    destroy = engine.destroy;
    on = engine.on;
  },
}));

const session = { mode: "remux", url: "/stream/index.m3u8", startPositionSeconds: 37 } as const;
function setup(nativeHls = false) {
  const element = Object.assign(new EventTarget(), {
    src: "", currentTime: 0, play: vi.fn(async () => {}), pause: vi.fn(), load: vi.fn(),
    removeAttribute: vi.fn(), canPlayType: () => nativeHls ? "maybe" : "",
  });
  return { element, video: element as unknown as HTMLVideoElement, error: vi.fn(), rejected: vi.fn() };
}

beforeEach(() => { vi.clearAllMocks(); });

it("direct playback seeks on metadata, without creating an HLS player", async () => {
  const { element, video, error, rejected } = setup();
  element.play.mockRejectedValueOnce(new Error("blocked"));
  const release = attachBrowserVideo(video, { ...session, mode: "direct" }, error, rejected);
  expect(element.src).toBe(session.url);
  element.dispatchEvent(new Event("loadedmetadata"));
  await Promise.resolve();
  expect(rejected).toHaveBeenCalledOnce();
  expect(element.currentTime).toBe(37);
  release();
  expect(element.pause).toHaveBeenCalledOnce();
  expect(element.removeAttribute).toHaveBeenCalledWith("src");
  expect(element.load).toHaveBeenCalledOnce();
  expect(engine.supported).not.toHaveBeenCalled();
});

it("ignores an HLS import that finishes after the session is replaced", async () => {
  const { element, video, error, rejected } = setup();
  attachBrowserVideo(video, session, error, rejected)();
  const release = attachBrowserVideo(video, { ...session, mode: "direct", url: "/next" }, error, rejected);
  await vi.dynamicImportSettled();
  expect(engine.attachMedia).not.toHaveBeenCalled();
  expect(element.src).toBe("/next");
  expect(error).not.toHaveBeenCalled();
  release();
});

it("prefers MSE, handles fatal errors only and ignores late callbacks", async () => {
  const { element, video, error, rejected } = setup(true);
  const release = attachBrowserVideo(video, session, error, rejected);
  await vi.dynamicImportSettled();
  expect(engine.loadSource).toHaveBeenCalledWith(session.url);
  expect(engine.attachMedia).toHaveBeenCalledWith(video);
  const ready = engine.on.mock.calls.find(([event]) => event === "manifest")?.[1];
  const failed = engine.on.mock.calls.find(([event]) => event === "error")?.[1];
  expect(ready).toBeTypeOf("function");
  expect(failed).toBeTypeOf("function");
  ready();
  expect(element.currentTime).toBe(0);
  failed("error", { fatal: false });
  expect(error).not.toHaveBeenCalled();
  failed("error", { fatal: true });
  expect(error).toHaveBeenCalledWith("video.streamFailed");
  release();
  ready();
  failed("error", { fatal: true });
  expect(error).toHaveBeenCalledOnce();
  expect(element.play).toHaveBeenCalledOnce();
  expect(engine.destroy).toHaveBeenCalledOnce();
});

it.each([true, false])("uses native HLS only if playable (available=%s)", async native => {
  engine.supported.mockReturnValueOnce(false);
  const { element, video, error, rejected } = setup(native);
  const release = attachBrowserVideo(video, session, error, rejected);
  await vi.dynamicImportSettled();
  if (native) {
    expect(element.src).toBe(session.url);
    element.dispatchEvent(new Event("loadedmetadata"));
    expect(element.play).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
  } else expect(error).toHaveBeenCalledWith("video.streamUnsupported");
  release();
});

it("surfaces a player initialization failure", async () => {
  engine.loadSource.mockImplementationOnce(() => { throw new Error("invalid source"); });
  const { video, error, rejected } = setup();
  const release = attachBrowserVideo(video, session, error, rejected);
  await vi.dynamicImportSettled();
  expect(error).toHaveBeenCalledWith("video.streamFailed");
  release();
  expect(engine.destroy).toHaveBeenCalledOnce();
});
