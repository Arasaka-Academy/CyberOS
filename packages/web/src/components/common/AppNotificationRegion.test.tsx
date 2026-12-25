import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../../i18n/index.js";
import { AppNotificationRegion } from "./AppNotificationRegion.js";

beforeAll(async () => { await initI18n(); });

function render(overrides: Partial<React.ComponentProps<typeof AppNotificationRegion>> = {}) {
  return renderToStaticMarkup(createElement(AppNotificationRegion, {
    error: null,
    successNotice: null,
    warningNotice: null,
    onDismissError: vi.fn(),
    onDismissSuccess: vi.fn(),
    onDismissWarning: vi.fn(),
    ...overrides
  }));
}

describe("AppNotificationRegion", () => {
  it("renders all notification tones with the existing accessibility contract", async () => {
    const html = render({
      error: "Request failed",
      successNotice: "Saved",
      warningNotice: "Review required"
    });
    expect(html).toContain('class="app-notification-region" aria-live="polite" aria-atomic="false"');
    expect(html).toContain('data-tone="error" role="alert"');
    expect(html).toContain('data-tone="success" role="status"');
    expect(html).toContain('data-tone="warning" role="status"');
    expect(html).toContain("Request failed");
    expect(html).toContain("Saved");
    expect(html).toContain("Review required");
    expect(html).toContain('aria-label="Dismiss notification"');
  });

  it("does not render an empty notification region", () => {
    expect(render()).toBe("");
  });

  it("keeps each tone independently optional", () => {
    const html = render({ successNotice: "Saved" });
    expect(html).toContain('data-tone="success"');
    expect(html).not.toContain('data-tone="error"');
    expect(html).not.toContain('data-tone="warning"');
  });
});
