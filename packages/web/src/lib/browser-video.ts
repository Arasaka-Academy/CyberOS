/**
 * [INPUT]: 视频元素、已就绪的播放会话和错误回调。
 * [OUTPUT]: 绑定直放或 HLS 视频源，返回停止播放和释放资源的函数。
 * [POS]: 浏览器视频源生命周期，切换会话后忽略旧模块与旧事件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { StreamSession } from "@cyberos/shared";
import type Hls from "hls.js";

export function attachBrowserVideo(
  video: HTMLVideoElement,
  session: Pick<StreamSession, "mode" | "url" | "startPositionSeconds">,
  onError: (key: "video.streamFailed" | "video.streamUnsupported") => void,
  onPlayRejected: () => void,
) {
  let hls: Hls | undefined;
  let disposed = false;
  const ready = () => {
    if (disposed) return;
    if (session.mode === "direct") video.currentTime = session.startPositionSeconds;
    void video.play().catch(() => { if (!disposed) onPlayRejected(); });
  };
  const attachNative = () => {
    video.src = session.url;
    video.addEventListener("loadedmetadata", ready, { once: true });
  };
  const attachHls = async () => {
    const { default: Hls } = await import("hls.js");
    if (disposed) return;
    // Prefer MSE for rolling playlists even when native capability hints succeed.
    if (!Hls.isSupported()) {
      if (video.canPlayType("application/vnd.apple.mpegurl")) attachNative();
      else onError("video.streamUnsupported");
      return;
    }
    hls = new Hls({ startPosition: 0, maxBufferLength: 24, backBufferLength: 8 });
    hls.loadSource(session.url);
    hls.attachMedia(video);
    hls.on(Hls.Events.MANIFEST_PARSED, ready);
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!disposed && data.fatal) onError("video.streamFailed");
    });
  };
  if (session.mode === "direct") attachNative();
  else void attachHls().catch(() => { if (!disposed) onError("video.streamFailed"); });

  return () => {
    disposed = true;
    video.pause();
    video.removeEventListener("loadedmetadata", ready);
    hls?.destroy();
    video.removeAttribute("src");
    video.load();
  };
}
