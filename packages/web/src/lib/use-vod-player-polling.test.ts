import { describe, expect, it } from "vitest";
import { vodPlayerPollingInterval } from "./use-vod-player-polling.js";

describe("vod player polling", () => {
  it("polls actively while playback can change frequently", () => {
    expect(vodPlayerPollingInterval("starting")).toBe(1_000);
    expect(vodPlayerPollingInterval("playing")).toBe(1_000);
    expect(vodPlayerPollingInterval("paused")).toBe(1_000);
    expect(vodPlayerPollingInterval("recovering")).toBe(1_000);
  });

  it("uses a slower interval for terminal and error states", () => {
    expect(vodPlayerPollingInterval("idle")).toBe(5_000);
    expect(vodPlayerPollingInterval("stopped")).toBe(5_000);
    expect(vodPlayerPollingInterval("error")).toBe(5_000);
  });
});
