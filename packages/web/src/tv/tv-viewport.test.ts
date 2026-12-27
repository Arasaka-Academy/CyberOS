import { describe, expect, it } from "vitest";
import { calculateTvScale } from "./tv-viewport.js";

describe("TV viewport scale", () => {
  it.each([
    [1920, 1080, 1],
    [1366, 768, 0.7111111111],
    [1024, 768, 0.5333333333],
    [3840, 2160, 2],
    [5120, 1440, 1.3333333333],
    [320, 240, 0.5]
  ])("fits %dx%d to the design scale", (width, height, expected) => {
    expect(calculateTvScale(width, height)).toBeCloseTo(expected, 3);
  });

  it("falls back to the design scale for an unavailable viewport", () => {
    expect(calculateTvScale(0, 0)).toBe(1);
    expect(calculateTvScale(Number.NaN, 1080)).toBe(1);
  });
});
