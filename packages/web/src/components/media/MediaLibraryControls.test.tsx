import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { i18n, initI18n } from "../../i18n/index.js";
import { MobileNavigationProvider } from "../../mobile/MobileNavigation.js";
import { MusicLibraryPanel } from "../music/MusicLibraryPanel.js";
import { MusicProvider } from "../music/MusicProvider.js";
import { PlaybackProvider } from "../playback/PlaybackProvider.js";
import { VideoLibraryPanel } from "../video/VideoLibraryPanel.js";

beforeAll(async () => {
  await initI18n();
  await i18n.changeLanguage("en");
});

afterEach(() => vi.unstubAllGlobals());

it("keeps refresh visible in both compact headers while the secondary menu is closed", () => {
  for (const app of ["music", "video"]) {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }), location: { hash: `#/app/${app}` } });
    const html = renderToStaticMarkup(
      <MobileNavigationProvider>
        <PlaybackProvider>
          <MusicProvider>
            {app === "music"
              ? <MusicLibraryPanel onOpenSettings={() => undefined} />
              : <VideoLibraryPanel onManage={() => undefined} />}
          </MusicProvider>
        </PlaybackProvider>
      </MobileNavigationProvider>
    );
    const header = html.match(/<header[\s\S]*?<\/header>/u)?.[0] ?? "";
    expect(header).toContain("mobile-header-actions");
    expect(header).toContain(`aria-label="${i18n.t(app === "music" ? "common.actions.refresh" : "video.refresh")}"`);
    expect(header).toContain('aria-busy="true"');
    expect(header.includes("mobile-more-button")).toBe(app === "video");
    expect(header).not.toContain("mobile-action-menu");
  }
});
