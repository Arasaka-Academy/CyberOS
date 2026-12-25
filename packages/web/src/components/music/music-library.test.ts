import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_FILTERS, getMusicContent, groupByDisc, musicQueryParams, playableTrackIds
} from "./music-library.js";

afterEach(() => vi.unstubAllGlobals());

describe("music library", () => {
  it("trims searches and keeps cursor, sort and active filters together", () => {
    const params = musicQueryParams("  blue sky  ", {
      ...DEFAULT_FILTERS, sourceId: "library", year: "2025", genre: "  Jazz ", favorite: true
    }, "a/b");
    expect(Object.fromEntries(new URLSearchParams(params))).toEqual({
      query: "blue sky", limit: "50", sort: "added", sourceId: "library", year: "2025",
      genre: "Jazz", favorite: "true", cursor: "a/b"
    });
  });

  it("pages search results independently using the same cancellation signal", async () => {
    const controller = new AbortController();
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (path: string, options: RequestInit) => {
      expect(options.signal).toBe(controller.signal);
      requests.push(path);
      const id = path.split("/").at(-1)?.split("?")[0];
      const more = path.includes("cursor=");
      return Response.json({ items: [{ id: more ? "additional" : id }], nextCursor: more ? null : id });
    });
    const first = await getMusicContent("search", null, "query=songs", controller.signal);
    const more = await getMusicContent("search", null, "query=songs&cursor=tracks", controller.signal, first, "tracks");
    expect(requests).toEqual([
      "/api/music/albums?query=songs", "/api/music/artists?query=songs", "/api/music/tracks?query=songs",
      "/api/music/tracks?query=songs&cursor=tracks"
    ]);
    expect(more.tracks.map((track) => track.id)).toEqual(["tracks", "additional"]);
    expect(more.tracksNextCursor).toBeNull();
    expect(more.albumsNextCursor).toBe("albums");
    expect(more.artistsNextCursor).toBe("artists");
    expect(more.albums).toBe(first.albums);
    expect(more.artists).toBe(first.artists);
  });

  it("sorts discs numerically and preserves track order and repeated songs", () => {
    const tracks = [
      { id: "b", discNumber: 2, missing: false },
      { id: "a", discNumber: null, missing: false },
      { id: "c", discNumber: 1, missing: true },
      { id: "b", discNumber: 2, missing: false }
    ];
    expect(groupByDisc(tracks)).toEqual([[1, [tracks[1], tracks[2]]], [2, [tracks[0], tracks[3]]]]);
    expect(playableTrackIds(tracks)).toEqual(["b", "a", "b"]);
  });
});
