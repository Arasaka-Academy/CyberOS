/**
 * [INPUT]: Mocked network and storage collectors.
 * [OUTPUT]: Verifies the status screen snapshot aggregation contract.
 * [POS]: Read-only API data aggregation regression tests.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import os from "node:os";
import { describe, expect, it, vi } from "vitest";
import type { SystemNetworkSummary, SystemNetworkTrafficSummary, SystemStorageSummary } from "@cyberos/shared";
import { collectStatusScreenSnapshot } from "./status-screen.js";
import { collectSystemNetwork, collectSystemNetworkTraffic, collectSystemStorage } from "./system-management.js";

vi.mock("./system-management.js", () => ({
  collectSystemNetwork: vi.fn(),
  collectSystemNetworkTraffic: vi.fn(),
  collectSystemStorage: vi.fn()
}));

describe("collectStatusScreenSnapshot", () => {
  it("projects the first sample safely and limits disks to five", async () => {
    vi.spyOn(os, "hostname").mockReturnValue("cyber-test");
    vi.spyOn(os, "uptime").mockReturnValue(123.4);
    vi.spyOn(os, "totalmem").mockReturnValue(1_000);
    vi.spyOn(os, "freemem").mockReturnValue(250);
    vi.spyOn(os, "cpus").mockReturnValue([
      { model: "test", speed: 1, times: { user: 10, nice: 0, sys: 10, idle: 80, irq: 0 } }
    ]);

    const network = {
      interfaces: [
        { id: "eth0", name: "eth0", kind: "ethernet", state: "connected", addresses: [{ family: "inet", address: "192.0.2.10", prefixLength: 24, cidr: "192.0.2.10/24", scope: null, label: null }] }
      ],
      issues: []
    } as unknown as SystemNetworkSummary;
    const traffic = { interfaces: [{ id: "eth0", name: "eth0", rxBytes: 100, txBytes: 20 }] } as unknown as SystemNetworkTrafficSummary;
    const storage = {
      disks: Array.from({ length: 6 }, (_, index) => ({
        id: `disk-${index}`,
        name: `sd${index}`,
        model: null,
        sizeBytes: 1_000,
        smart: { health: "passed" }
      })),
      pools: [{ id: "pool-1", name: "Pool 1", status: "ready", totalBytes: 10_000, usedBytes: 2_500, availableBytes: 7_500, usedPercent: 25 }],
      issues: []
    } as unknown as SystemStorageSummary;
    vi.mocked(collectSystemNetwork).mockResolvedValue(network);
    vi.mocked(collectSystemNetworkTraffic).mockResolvedValue(traffic);
    vi.mocked(collectSystemStorage).mockResolvedValue(storage);

    const snapshot = await collectStatusScreenSnapshot();
    expect(snapshot).toMatchObject({
      hostname: "cyber-test",
      uptimeSeconds: 123,
      cpuUsagePercent: null,
      memory: { totalBytes: 1_000, usedBytes: 750, usedPercent: 75 },
      network: { interfaces: [{ id: "eth0", rxBytes: 100, txBytes: 20, rxBytesPerSecond: null, txBytesPerSecond: null }] },
      pools: [{ id: "pool-1", usedPercent: 25 }]
    });
    expect(snapshot.disks).toHaveLength(5);
    expect(snapshot.disks[0]).toMatchObject({ status: "healthy", smart: "passed" });
    expect(snapshot.issues).toEqual([]);
  });
});
