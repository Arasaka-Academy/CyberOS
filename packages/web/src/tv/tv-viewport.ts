/**
 * [INPUT]: TV 浏览器的 CSS 视口尺寸。
 * [OUTPUT]: 与设计基准匹配的 TV 尺度变量。
 * [POS]: TV 入口的分辨率适配边界；不读取物理显示器或改变页面路由。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2;

export function calculateTvScale(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 1;
  }
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.min(width / DESIGN_WIDTH, height / DESIGN_HEIGHT)));
}

export function mountTvViewportScale(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let frame = 0;
  const update = () => {
    frame = 0;
    const viewport = window.visualViewport;
    const width = viewport?.width || window.innerWidth;
    const height = viewport?.height || window.innerHeight;
    document.documentElement.style.setProperty("--tv-scale", calculateTvScale(width, height).toFixed(3));
  };
  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(update);
  };

  update();
  window.addEventListener("resize", schedule, { passive: true });
  window.visualViewport?.addEventListener("resize", schedule, { passive: true });
  return () => {
    window.removeEventListener("resize", schedule);
    window.visualViewport?.removeEventListener("resize", schedule);
    if (frame) window.cancelAnimationFrame(frame);
  };
}
