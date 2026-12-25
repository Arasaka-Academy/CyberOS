import { describe, expect, it } from "vitest";
import type { VodPlayerStatus } from "../api.js";
import { createVodPlayerErrorStatus, vodPlayerErrorCode } from "./use-vod-player-actions.js";

function status(overrides: Partial<VodPlayerStatus> = {}): VodPlayerStatus {
  return {
    state: "playing",
    sessionId: "session-1",
    serviceInstanceId: "instance-1",
    revision: 4,
    storagePoolId: "pool-1",
    relativePath: "old/clip.mp4",
    fileName: "old-clip.mp4",
    mediaFileId: "media-1",
    videoOutput: "drm",
    positionSeconds: 30,
    durationSeconds: 120,
    volume: 75,
    retryCount: 2,
    nextRetryAt: "2026-12-25T00:00:00.000Z",
    audioDeviceId: "audio-1",
    effectiveAudioDeviceId: "audio-1",
    audioFallbackReason: null,
    audioTracks: [],
    subtitleTracks: [],
    selectedAudioTrackId: null,
    selectedSubtitleTrackId: null,
    capabilities: {
      mpvAvailable: true,
      drmAvailable: true,
      audioAvailable: true,
      hardwareDecode: "enabled",
      error: null
    },
    error: null,
    errorCode: null,
    updatedAt: "2026-12-25T00:00:00.000Z",
    ...overrides
  };
}

describe("VOD player action boundaries", () => {
  it("keeps supported API error codes and normalizes unknown codes", () => {
    expect(vodPlayerErrorCode({ code: "SOURCE_CHANGED" })).toBe("SOURCE_CHANGED");
    expect(vodPlayerErrorCode({ code: "UNEXPECTED" })).toBe("INTERNAL");
    expect(vodPlayerErrorCode(new Error("offline"))).toBe("INTERNAL");
  });

  it("preserves playback state while adding the current error context", () => {
    const next = createVodPlayerErrorStatus(
      status(),
      { code: "PLAYBACK_FAILED", message: "decoder stopped" },
      { storagePoolId: "pool-2", selectedFilePath: "new/clip.mp4", previewFileName: "new-clip.mp4" },
      "2026-12-25T00:01:00.000Z"
    );
    expect(next.state).toBe("error");
    expect(next.errorCode).toBe("PLAYBACK_FAILED");
    expect(next.storagePoolId).toBe("pool-2");
    expect(next.relativePath).toBe("new/clip.mp4");
    expect(next.fileName).toBe("new-clip.mp4");
    expect(next.positionSeconds).toBe(30);
    expect(next.durationSeconds).toBe(120);
    expect(next.retryCount).toBe(2);
    expect(next.serviceInstanceId).toBe("client-error");
  });

  it("builds a usable error status without a prior daemon snapshot", () => {
    const next = createVodPlayerErrorStatus(
      null,
      new Error("player unavailable"),
      { storagePoolId: "pool-1", selectedFilePath: "clip.mp4", previewFileName: null },
      "2026-12-25T00:02:00.000Z"
    );
    expect(next.sessionId).toBeNull();
    expect(next.relativePath).toBe("clip.mp4");
    expect(next.fileName).toBe("clip.mp4");
    expect(next.capabilities.mpvAvailable).toBe(false);
    expect(next.capabilities.error).toBe("player unavailable");
    expect(next.updatedAt).toBe("2026-12-25T00:02:00.000Z");
  });
});
