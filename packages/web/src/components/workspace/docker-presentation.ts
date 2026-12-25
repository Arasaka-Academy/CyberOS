/**
 * [INPUT]: 容器状态与资源采样。
 * [OUTPUT]: 容器状态色、内存、百分比及历史采样。
 * [POS]: Docker 列表、详情和压力图共用的计算。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { DockerContainer, DockerSummary } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import type { StatusTone, Translate } from "./ManagementWidgets.js";

export interface DockerPressurePoint {
  timestamp: number;
  cpu: number | null;
  memory: number | null;
}

export function containerStateTone(state: string, status = ""): StatusTone {
  const normalizedStatus = status.toLowerCase();
  if (state === "exited" || state === "dead" || normalizedStatus.includes("unhealthy") || normalizedStatus.includes("error")) {
    return "offline";
  }
  if (state === "running") {
    return "ready";
  }
  if (state === "paused" || state === "restarting" || state === "created" || state === "creating") {
    return "warning";
  }
  return "neutral";
}

export function formatContainerMemory(container: DockerContainer, locale: SupportedLocale): string {
  if (container.memoryUsageBytes === null) {
    return "-";
  }
  return formatBytes(container.memoryUsageBytes, locale);
}

export function formatPercent(value: number | null, locale: SupportedLocale): string {
  if (value === null) {
    return "-";
  }
  return `${formatLocaleNumber(value, locale, { maximumFractionDigits: 1 })}%`;
}

export function dockerPressurePoint(summary: DockerSummary): DockerPressurePoint | null {
  const cpu = typeof summary.metrics.cpuPercent === "number" && Number.isFinite(summary.metrics.cpuPercent)
    ? clampPressure(summary.metrics.cpuPercent)
    : null;
  const memory = typeof summary.metrics.memoryPercent === "number" && Number.isFinite(summary.metrics.memoryPercent)
    ? clampPressure(summary.metrics.memoryPercent)
    : null;
  if (cpu === null && memory === null) {
    return null;
  }
  const timestamp = Date.parse(summary.collectedAt);
  return { timestamp: Number.isFinite(timestamp) ? timestamp : Date.now(), cpu, memory };
}

function clampPressure(value: number): number {
  return Math.max(0, Math.min(value, 100));
}

export function pressureTone(value: number | null): StatusTone {
  if (value === null) {
    return "neutral";
  }
  if (value >= 85) {
    return "offline";
  }
  if (value >= 65) {
    return "warning";
  }
  return "ready";
}

export function appendPressureSample(previous: DockerPressurePoint[], sample: DockerPressurePoint) {
  const last = previous.at(-1);
  if (last && Math.abs(last.timestamp - sample.timestamp) < 1000) {
    return [...previous.slice(0, -1), sample];
  }
  return [...previous, sample].slice(-36);
}

export function dockerEmptyState(enabled: boolean, loading: boolean, t: Translate, kind: "containers" | "compose" = "containers"): string {
  if (loading) return t("common.states.loading");
  if (!enabled) return t("workspace.management.docker.disabledEmpty");
  return t(kind === "compose" ? "workspace.management.docker.noComposeProjects" : "workspace.management.docker.noContainers");
}
