import { describe, expect, it } from "vitest";
import type { StorageSummary } from "../api.js";
import { availableStoragePoolOptions } from "./use-storage-summary-runtime.js";

function summary(): StorageSummary {
  return {
    pools: [
      { id: "pool-1", mountpoint: "/cyberos/data/pool-1", filesystem: "btrfs", status: "ready" },
      { id: "pool-offline", mountpoint: "/cyberos/data/offline", filesystem: "ext4", status: "offline" }
    ]
  } as StorageSummary;
}

describe("storage summary runtime", () => {
  it("keeps only available pools and maps them to workspace options", () => {
    expect(availableStoragePoolOptions(summary())).toEqual([{
      id: "pool-1",
      name: "pool-1",
      mountpoint: "/cyberos/data/pool-1",
      path: ".",
      filesystem: "btrfs",
      status: "ready"
    }]);
  });

  it("returns an empty option list before the summary is loaded", () => {
    expect(availableStoragePoolOptions(null)).toEqual([]);
  });
});
