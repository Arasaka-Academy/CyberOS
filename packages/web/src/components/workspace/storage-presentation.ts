/**
 * [INPUT]: 磁盘与存储池摘要。
 * [OUTPUT]: 状态、容量、占用和 SMART 值格式化。
 * [POS]: 存储图表、明细和列表的共享计算。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { StorageSummary } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import type { StatusTone, Translate } from "./ManagementWidgets.js";

export type GaugeTone = "ready" | "warning" | "danger" | "neutral";

export type StorageDisk = StorageSummary["disks"][number];
export type SystemStoragePool = StorageSummary["pools"][number];

export interface DiskCapacityUsage {
  totalBytes: number | null;
  usedBytes: number | null;
  availableBytes: number | null;
  ratio: number | null;
  pool: SystemStoragePool | null;
  mountTargets: string[];
}

export function clampStorageRatio(value: number): number {
  return Math.max(0, Math.min(value, 1));
}

export function storageHealthColor(tone: GaugeTone, readyColor = "var(--success-text)"): string {
  if (tone === "danger") {
    return "var(--danger-text)";
  }
  if (tone === "warning") {
    return "var(--warning-text)";
  }
  if (tone === "ready") {
    return readyColor;
  }
  return "var(--neutral-status-text)";
}

export function formatNullableBytes(value: number | null | undefined, locale: SupportedLocale, t: Translate): string {
  return typeof value !== "number" ? t("common.dash") : formatBytes(value, locale);
}

export function formatRatioPercent(value: number | null, locale: SupportedLocale, t: Translate): string {
  return value === null ? t("common.dash") : `${formatLocaleNumber(value * 100, locale, { maximumFractionDigits: 1 })}%`;
}

export function storagePoolTone(pool: SystemStoragePool): StatusTone {
  if (pool.status === "ready") {
    return "ready";
  }
  if (pool.status === "warning") {
    return "warning";
  }
  if (pool.status === "offline") {
    return "offline";
  }
  return "neutral";
}

export function storagePoolStatusLabel(pool: SystemStoragePool, t: Translate): string {
  if (pool.status === "ready") {
    return t("workspace.management.states.ready");
  }
  if (pool.status === "warning") {
    return t("workspace.management.states.attention");
  }
  if (pool.status === "offline") {
    return t("workspace.management.states.offline");
  }
  return t("common.states.unknown");
}

export function formatStorageUsage(pool: SystemStoragePool, locale: SupportedLocale, t: Translate): string {
  if (pool.totalBytes === null || pool.usedBytes === null) {
    return t("common.dash");
  }
  return `${formatBytes(pool.usedBytes, locale)} / ${formatBytes(pool.totalBytes, locale)} (${formatRatioPercent(pool.usedPercent, locale, t)})`;
}

export function smartGaugeTone(health: StorageDisk["smart"]["health"]): GaugeTone {
  if (health === "passed") {
    return "ready";
  }
  if (health === "failed" || health === "error") {
    return "danger";
  }
  return "neutral";
}

export function smartHealthLabel(health: StorageDisk["smart"]["health"], t: Translate): string {
  return t(`workspace.management.storage.smart.${health}`);
}

export function diskCapacityUsage(disk: StorageDisk, summary: StorageSummary): DiskCapacityUsage {
  const devicePaths = new Set([disk.path, ...disk.partitions.map((partition) => partition.path)]);
  const pool = summary.pools.find((candidate) => (
    candidate.memberDevices.some((device) => devicePaths.has(device) || diskOwnsDevicePath(disk.path, device))
  )) ?? null;

  if (pool) {
    const ratio = pool.totalBytes !== null && pool.totalBytes > 0 && pool.usedBytes !== null
        ? clampStorageRatio(pool.usedBytes / pool.totalBytes)
        : pool.usedPercent;
    const totalBytes = disk.sizeBytes;
    const usedBytes = totalBytes !== null && ratio !== null ? Math.round(totalBytes * ratio) : null;
    return {
      totalBytes,
      usedBytes,
      availableBytes: totalBytes !== null && usedBytes !== null ? Math.max(totalBytes - usedBytes, 0) : null,
      ratio,
      pool,
      mountTargets: pool.mountpoint ? [pool.mountpoint] : []
    };
  }

  const mountsBySource = new Map(
    summary.mounts
      .filter((mount) => devicePaths.has(mount.source))
      .map((mount) => [mount.source, mount] as const)
  );
  const mounts = [...mountsBySource.values()];
  const measuredUsed = sumPresent(mounts.map((mount) => mount.usedBytes));
  const measuredTotal = sumPresent(mounts.map((mount) => mount.totalBytes));
  const totalBytes = disk.sizeBytes ?? measuredTotal;
  const ratio = totalBytes !== null && totalBytes > 0 && measuredUsed !== null
    ? clampStorageRatio(measuredUsed / totalBytes)
    : null;

  return {
    totalBytes,
    usedBytes: measuredUsed,
    availableBytes: totalBytes !== null && measuredUsed !== null ? Math.max(totalBytes - measuredUsed, 0) : null,
    ratio,
    pool: null,
    mountTargets: mounts.map((mount) => mount.target)
  };
}

function diskOwnsDevicePath(diskPath: string, devicePath: string): boolean {
  if (!devicePath.startsWith(diskPath)) {
    return false;
  }
  const suffix = devicePath.slice(diskPath.length);
  return /^\d+$/u.test(suffix) || /^p\d+$/u.test(suffix);
}

function sumPresent(values: Array<number | null>): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? present.reduce((sum, value) => sum + value, 0) : null;
}

export function diskCapacitySource(usage: DiskCapacityUsage, t: Translate): string {
  if (usage.pool) {
    return t("workspace.management.storage.diskCapacityPoolSource", { name: usage.pool.name });
  }
  if (usage.mountTargets.length) {
    return t("workspace.management.storage.diskCapacityMountSource", { targets: usage.mountTargets.join(", ") });
  }
  return t("workspace.management.storage.diskCapacityUnavailable");
}

export function storageMediaLabel(disk: StorageDisk, t: Translate): string {
  if (disk.rotational === true) {
    return t("workspace.management.storage.diskMedia.hdd");
  }
  if (disk.rotational === false) {
    return t("workspace.management.storage.diskMedia.ssd");
  }
  return t("common.states.unknown");
}

export function formatBoolean(value: boolean | null | undefined, t: Translate): string {
  if (typeof value !== "boolean") {
    return t("common.dash");
  }
  return value ? t("common.yes") : t("common.no");
}

export function formatTemperature(value: number | null | undefined, locale: SupportedLocale, t: Translate): string {
  return typeof value !== "number"
    ? t("common.dash")
    : t("workspace.management.storage.diskMeta.temperature", { value: formatLocaleNumber(value, locale) });
}

export function formatHours(value: number | null | undefined, locale: SupportedLocale, t: Translate): string {
  return typeof value !== "number"
    ? t("common.dash")
    : t("workspace.management.storage.diskMeta.powerOn", { value: formatLocaleNumber(value, locale) });
}

export function formatPercentValue(value: number | null | undefined, locale: SupportedLocale, t: Translate): string {
  return typeof value !== "number" ? t("common.dash") : `${formatLocaleNumber(value, locale, { maximumFractionDigits: 1 })}%`;
}

export function formatCapacityPercent(value: number, locale: SupportedLocale): string {
  if (value > 0 && value < 0.1) {
    return "<0.1%";
  }
  return `${formatLocaleNumber(value, locale, { maximumFractionDigits: 1 })}%`;
}

export function usageGaugeTone(value: number | null): GaugeTone {
  if (value === null) {
    return "neutral";
  }
  if (value >= 0.85) {
    return "danger";
  }
  if (value >= 0.65) {
    return "warning";
  }
  return "ready";
}
