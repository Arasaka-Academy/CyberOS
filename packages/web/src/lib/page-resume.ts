/**
 * [INPUT]: 页面恢复同步回调。
 * [OUTPUT]: 仅在页面可见时处理恢复可见与重新联网事件，返回清理函数。
 * [POS]: 工作队列、通知与下载列表的浏览器生命周期。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export function onPageResume(refresh: () => void) {
  const sync = () => { if (document.visibilityState === "visible") refresh(); };
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("online", sync);
  return () => {
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("online", sync);
  };
}
