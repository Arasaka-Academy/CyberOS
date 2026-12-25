/**
 * [INPUT]: 桌面导航、移动应用登记表、加载页标题和中英文翻译。
 * [OUTPUT]: 验证面板顺序、选中状态、名称和入口图标。
 * [POS]: 桌面和移动入口共享面板定义的回归验证。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { WORKSPACE_PANEL_HEADERS, WORKSPACE_PANEL_IDS } from "../../config/workspace-panels.js";
import { i18n, initI18n } from "../../i18n/index.js";
import { APP_REGISTRY, WORKSPACE_APPS } from "../../mobile/apps.js";
import { WorkspacePanelRail } from "./WorkspacePanelRail.js";

beforeAll(async () => { await initI18n(); });

describe("workspace panel rail", () => {
  it("preserves the distinct rail and app registry order", () => {
    const shared = ["terminal", "downloads", "monitoring", "nvr", "docker", "virtualMachines", "network", "storage", "shares"];
    expect(WORKSPACE_PANEL_IDS).toEqual(["files", "photos", "music", "video", ...shared]);
    expect(WORKSPACE_APPS.map(panel => panel.id)).toEqual(WORKSPACE_PANEL_IDS);
    expect(APP_REGISTRY.map(app => app.id)).toEqual(["files", "photos", "video", "music", ...shared, "agent", "settings"]);
  });

  it.each(["en", "zh-CN"])("labels the current panel and all navigation and loading states in %s", async language => {
    await i18n.changeLanguage(language);
    const html = renderToStaticMarkup(<WorkspacePanelRail activePanel="storage" onSelect={vi.fn()} />);
    const buttons = html.match(/<button\b[\s\S]*?<\/button>/gu) ?? [];
    expect(buttons).toHaveLength(WORKSPACE_PANEL_IDS.length);
    for (const [index, panel] of WORKSPACE_APPS.entries()) {
      const button = buttons[index]!;
      for (const key of [panel.labelKey, panel.shortLabelKey, ...WORKSPACE_PANEL_HEADERS[panel.id]]) {
        expect(i18n.getResource(language, "translation", key), key).toMatch(/\S/);
      }
      expect(button).toContain(`aria-label="${i18n.t(panel.labelKey)}"`);
      expect(button).toContain(`data-tooltip="${i18n.t(panel.labelKey)}"`);
      expect(button).toContain(`<span>${i18n.t(panel.shortLabelKey)}</span>`);
      expect(button.includes('aria-current="page"')).toBe(panel.id === "storage");
      if (panel.id === "storage") expect(button).toContain("lucide-hard-drive");
    }
  });
});
