import { describe, expect, it } from "vitest";
import { videoListMode, videoPageQuery, videoSelection } from "./video-library.js";
import { matchesTakeoverSession, videoStartPosition } from "./useVideoPlayback.js";

describe("video library", () => {
  it("keeps the home and collections landing pages until a scope or filter is applied", () => {
    expect(videoListMode("home", { sort: "title" })).toBe(false);
    expect(videoListMode("collections", {})).toBe(false);
    expect(videoListMode("collections", { collectionId: "my-film-list" })).toBe(true);
    expect(videoListMode("home", { watched: false })).toBe(true);
    expect(videoListMode("home", { sort: "year" })).toBe(true);
    expect(videoListMode("watchlist", {})).toBe(true);
    expect(videoListMode("movie", {})).toBe(true);
    expect(videoListMode("series", {})).toBe(true);
  });

  it("keeps the same filters and scope when requesting another page", () => {
    const scope = { collectionId: "movies", query: "films", watched: false };
    const first = videoPageQuery("movie", scope);
    expect(first).toEqual({ ...scope, kind: "movie", limit: 40 });
    expect(videoPageQuery("movie", scope, "next")).toEqual({ ...first, cursor: "next" });
    expect(videoPageQuery("watchlist", {})).toEqual({ watchlist: true, limit: 40 });
    expect(videoPageQuery("series", {})).toEqual({ kind: "series", limit: 40 });
  });

  it("selects a requested version and season before the next episode and saved progress", () => {
    const detail = {
      files: [],
      seasons: [
        { seasonNumber: 1, episodes: [{ files: [{ id: "hd" }, { id: "4k" }] }] },
        { seasonNumber: 2, episodes: [{ files: [{ id: "s2" }] }] }
      ],
      nextFileId: "s2",
      progress: { fileId: "4k" }
    };
    expect(videoSelection(detail, "hd")).toEqual({ selected: "hd", season: 1 });
    expect(videoSelection(detail)).toEqual({ selected: "s2", season: 2 });
    expect(videoSelection({ ...detail, nextFileId: null })).toEqual({ selected: "4k", season: 1 });
    expect(videoSelection({ ...detail, seasons: [] })).toEqual({ selected: "", season: null });
  });

  it("resumes unfinished media but restarts completed files", () => {
    expect(videoStartPosition({ completed: false, positionSeconds: 27 })).toBe(27);
    expect(videoStartPosition({ completed: true, positionSeconds: 27 })).toBe(0);
    expect(videoStartPosition(undefined)).toBe(0);
  });

  it("rejects a takeover if the service or the session has changed since confirmation", () => {
    const confirmation = { instance: "one", sessionId: "music" };
    const current = { serviceInstanceId: "one", sessionId: "music" };
    expect(matchesTakeoverSession(current, confirmation)).toBe(true);
    expect(matchesTakeoverSession({ ...current, serviceInstanceId: "two" }, confirmation)).toBe(false);
    expect(matchesTakeoverSession({ ...current, sessionId: "other" }, confirmation)).toBe(false);
    expect(matchesTakeoverSession(null, confirmation)).toBe(false);
  });
});
