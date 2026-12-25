/**
 * [INPUT]: 工作区加载骨架与分类元数据。
 * [OUTPUT]: 验证标题栏、忙碌反馈和特殊面板图标。
 * [POS]: 面板按需加载时的展示契约回归。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { i18n, initI18n } from "../../i18n/index.js";
import { WORKSPACE_PANEL_IDS } from "../../lib/workspace-panel-settings.js";
import { WorkspacePanelLoading } from "./WorkspacePanelLoading.js";

beforeAll(async () => { await initI18n(); });
beforeEach(async () => { await i18n.changeLanguage("en"); });

describe("workspace module loading", () => {
  it("keeps the Music heading and the storage dashboard icon during a Chinese cold load", async () => {
    await i18n.changeLanguage("zh-CN");
    const music = renderToStaticMarkup(createElement(WorkspacePanelLoading, { panel: "music" }));
    const storage = renderToStaticMarkup(createElement(WorkspacePanelLoading, { panel: "storage" }));
    expect(music).toContain(">Music</h2>");
    expect(storage).toContain("lucide-database");
  });

  it.each(WORKSPACE_PANEL_IDS)("keeps the %s titlebar and an accessible busy button during a cold load", (panel) => {
    const html = renderToStaticMarkup(createElement(WorkspacePanelLoading, { panel }));
    const header = html.match(/<header\b[\s\S]*?<\/header>/u)?.[0] ?? "";
    expect(header).toContain("app-titlebar");
    expect(header).toMatch(/<h2[^>]*>[^<]+<\/h2>/u);
    expect(header).toContain('aria-busy="true"');
    expect(header).toContain('aria-label="Loading"');
    expect(html).toContain('class="management-skeleton-block');
  });
});
