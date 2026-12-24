import { describe, expect, it } from "vitest";
import { renamedPath } from "./use-workspace-file-operations.js";

describe("renamedPath", () => {
  it("updates the selected file when the file itself is renamed", () => {
    expect(renamedPath("docs/readme.md", "docs/readme.md", "docs/README.md")).toBe("docs/README.md");
  });

  it("keeps a selected descendant inside a renamed directory", () => {
    expect(renamedPath("docs/reference/api.md", "docs", "manuals")).toBe("manuals/reference/api.md");
  });

  it("does not rewrite a similarly prefixed sibling", () => {
    expect(renamedPath("docs-old/readme.md", "docs", "manuals")).toBeNull();
  });

  it("returns null for an unrelated path", () => {
    expect(renamedPath("media/video.mp4", "docs", "manuals")).toBeNull();
  });
});
