import { afterEach, expect, it, vi } from "vitest";
import { onPageResume } from "./page-resume.js";

afterEach(() => { vi.unstubAllGlobals(); });

it("refreshes visible pages on resume or reconnect and removes both listeners on cleanup", () => {
  const page = Object.assign(new EventTarget(), { visibilityState: "hidden" });
  const browser = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", browser);
  const refresh = vi.fn();
  const unsubscribe = onPageResume(refresh);
  const online = () => browser.dispatchEvent(new Event("online"));
  const visibility = () => page.dispatchEvent(new Event("visibilitychange"));
  visibility();
  online();
  expect(refresh).not.toHaveBeenCalled();
  page.visibilityState = "visible";
  visibility();
  online();
  expect(refresh).toHaveBeenCalledTimes(2);
  unsubscribe();
  visibility();
  online();
  expect(refresh).toHaveBeenCalledTimes(2);
});
