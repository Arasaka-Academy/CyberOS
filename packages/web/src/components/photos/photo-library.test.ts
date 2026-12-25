import { describe, expect, it } from "vitest";
import { retainVisibleSelection } from "./photo-library.js";

describe("photo snapshot selection", () => {
  it("keeps selected IDs on page append and removes only those missing from a new snapshot", () => {
    const selection = new Set(["b", "a"]);
    expect(retainVisibleSelection(selection, [{ id: "a" }, { id: "b" }, { id: "c" }])).toBe(selection);
    expect(retainVisibleSelection(selection, [{ id: "b" }, { id: "c" }])).toEqual(new Set(["b"]));
    expect(retainVisibleSelection(selection, [])).toEqual(new Set());
    expect([...selection]).toEqual(["b", "a"]);
  });
});
