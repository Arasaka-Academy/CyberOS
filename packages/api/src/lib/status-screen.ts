/**
 * [INPUT]: Host OS counters and the existing network/storage collectors.
 * [OUTPUT]: A compact, safe snapshot for the configurable status screen.
 * [POS]: Read-only aggregation boundary shared by the Web preview and future OLED service.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import os from "node:os";
import type { StatusScreenSnapshot } from "@cyberos/shared";
import { collectSystemNetwork, collectSystemNetworkTraffic, collectSystemStorage, type SystemManagementDependencies } from "./system-management.js";

let previousCpu: { at: number; idle: number; total: number } | null = null;
const previousTraffic = new Map<string, { at: number; rxBytes: number; txBytes: number }>();

export async function collectStatusScreenSnapshot(
  dependencies: SystemManagementDependencies = {}
): Promise<StatusScreenSnapshot> {
  const [network, traffic, storage] = await Promise.all([
    collectSystemNetwork(dependencies),
    collectSystemNetworkTraffic(dependencies),
    collectSystemStorage(dependencies)
  ]);
  const collectedAt = new Date().toISOString();
  const now = Date.now();
  const cpuUsagePercent = cpuUsage();
  const trafficById = new Map(traffic.interfaces.map((item) => [item.id, item]));
  const interfaces = network.interfaces
    .filter((item) => item.kind === "ethernet" || item.kind === "wireless")
    .map((item) => {
      const counter = trafficById.get(item.id);
      const previous = previousTraffic.get(item.id);
      const elapsed = previous ? Math.max(now - previous.at, 1) / 1000 : null;
      const result = {
        id: item.id,
        name: item.name,
        state: item.state,
        addresses: item.addresses,
        rxBytes: counter?.rxBytes ?? 0,
        txBytes: counter?.txBytes ?? 0,
        rxBytesPerSecond: elapsed && counter ? Math.max(counter.rxBytes - previous!.rxBytes, 0) / elapsed : null,
        txBytesPerSecond: elapsed && counter ? Math.max(counter.txBytes - previous!.txBytes, 0) / elapsed : null
      };
      if (counter) previousTraffic.set(item.id, { at: now, rxBytes: counter.rxBytes, txBytes: counter.txBytes });
      return result;
    });
  for (const item of traffic.interfaces) {
    if (!previousTraffic.has(item.id)) previousTraffic.set(item.id, { at: now, rxBytes: item.rxBytes, txBytes: item.txBytes });
  }
  const totalMemoryBytes = os.totalmem();
  const freeMemoryBytes = os.freemem();
  const usedBytes = Math.max(totalMemoryBytes - freeMemoryBytes, 0);
  return {
    collectedAt,
    hostname: os.hostname(),
    uptimeSeconds: Math.round(os.uptime()),
    cpuUsagePercent,
    memory: { totalBytes: totalMemoryBytes, usedBytes, usedPercent: ratio(usedBytes, totalMemoryBytes) },
    network: { interfaces },
    disks: storage.disks.slice(0, 5).map((disk) => ({
      id: disk.id,
      name: disk.name,
      model: disk.model,
      sizeBytes: disk.sizeBytes,
      status: disk.smart.health === "passed" ? "healthy" : disk.smart.health,
      smart: disk.smart.health
    })),
    pools: storage.pools.map((pool) => ({
      id: pool.id,
      name: pool.name,
      status: pool.status,
      totalBytes: pool.totalBytes,
      usedBytes: pool.usedBytes,
      availableBytes: pool.availableBytes,
      usedPercent: pool.usedPercent
    })),
    issues: [...network.issues, ...storage.issues]
  };
}

function cpuUsage(): number | null {
  const cpus = os.cpus();
  if (!cpus.length) return null;
  const idle = cpus.reduce((sum, cpu) => sum + cpu.times.idle, 0);
  const total = cpus.reduce((sum, cpu) => sum + Object.values(cpu.times).reduce((inner, value) => inner + value, 0), 0);
  const now = Date.now();
  const previous = previousCpu;
  previousCpu = { at: now, idle, total };
  if (!previous || total <= previous.total || idle < previous.idle) return null;
  const totalDelta = total - previous.total;
  return Math.round(Math.max(0, Math.min(1, 1 - (idle - previous.idle) / totalDelta)) * 1000) / 10;
}

function ratio(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
}
