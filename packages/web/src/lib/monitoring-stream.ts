/**
 * [INPUT]: 监控流消息、已有快照与时间窗口。
 * [OUTPUT]: 事件解析、序列缺口判断和增量数据合并。
 * [POS]: 不依赖组件的监控数据处理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { MonitoringOverview, MonitoringQueryResponse, MonitoringStreamEvent } from "../api.js";

export function mergeMonitoringSamples(
  current: MonitoringQueryResponse,
  event: Extract<MonitoringStreamEvent, { type: "samples" }>,
  rangeDurationMs: number
): MonitoringQueryResponse {
  const eventTimes = event.samples.map((sample) => Date.parse(sample.timestamp)).filter(Number.isFinite);
  if (eventTimes.length === 0) return current;
  const currentEndMs = Date.parse(current.end);
  const latestEventMs = Math.max(...eventTimes);
  const liveStepMs = Math.max(1_000, Math.min(...current.series.map((item) => item.stepMs), 60_000));
  const endMs = Math.max(currentEndMs, latestEventMs + (latestEventMs >= currentEndMs ? liveStepMs : 0));
  const startMs = endMs - rangeDurationMs;
  const series = current.series.map((item) => {
    const points = new Map(item.points.map((point) => [point.timestamp, point.value]));
    for (const sample of event.samples) {
      if (sample.metric !== item.metric || !sameLabels(item.labels, sample.labels)) continue;
      const timestampMs = Date.parse(sample.timestamp);
      if (!Number.isFinite(timestampMs) || timestampMs < startMs || timestampMs >= endMs) continue;
      const bucketMs = startMs + Math.floor((timestampMs - startMs) / item.stepMs) * item.stepMs;
      const bucket = new Date(bucketMs).toISOString();
      points.set(bucket, item.transform === "rate" ? sample.rate : sample.value);
    }
    return {
      ...item,
      points: [...points.entries()]
        .filter(([timestamp]) => {
          const timestampMs = Date.parse(timestamp);
          return timestampMs >= startMs && timestampMs < endMs;
        })
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([timestamp, value]) => ({ timestamp, value }))
    };
  });
  return {
    start: new Date(startMs).toISOString(),
    end: new Date(endMs).toISOString(),
    series
  };
}

export function mergeMonitoringOverview(
  current: MonitoringOverview,
  event: Extract<MonitoringStreamEvent, { type: "samples" }>
): MonitoringOverview {
  const latest = [...current.latest];
  for (const sample of event.samples) {
    const index = latest.findIndex((item) => item.metric === sample.metric && sameLabels(item.labels, sample.labels));
    const next = {
      metric: sample.metric,
      labels: sample.labels,
      value: sample.value,
      sampledAt: sample.timestamp
    };
    if (index >= 0) latest[index] = next;
    else latest.push(next);
  }
  const collectors = [...current.collectors];
  for (const collector of event.collectors) {
    const next = {
      collector: collector.collector,
      state: collector.state,
      lastAttemptAt: collector.lastAttemptAt,
      lastSuccessAt: collector.lastSuccessAt,
      durationMs: collector.durationMs,
      consecutiveFailures: collector.consecutiveFailures,
      error: collector.error
    };
    const index = collectors.findIndex((item) => item.collector === next.collector);
    if (index >= 0) collectors[index] = next;
    else collectors.push(next);
  }
  return { ...current, status: event.status, sampledAt: event.sampledAt, latest, collectors };
}

export function parseMonitoringEvent(event: Event): MonitoringStreamEvent | null {
  if (!(event instanceof MessageEvent) || typeof event.data !== "string") return null;
  try {
    const value: unknown = JSON.parse(event.data);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const candidate = value as { protocolVersion?: unknown; type?: unknown };
    return candidate.protocolVersion === 1 && typeof candidate.type === "string"
      ? value as MonitoringStreamEvent
      : null;
  } catch {
    return null;
  }
}

export function hasSequenceGap(
  sequences: Partial<Record<"monitor" | "alerter", number>>,
  source: "monitor" | "alerter",
  sequence: number
): boolean {
  const previous = sequences[source];
  sequences[source] = sequence;
  return previous !== undefined && sequence !== previous + 1;
}

function sameLabels(left: Record<string, string>, right: Record<string, string>): boolean {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length && leftKeys.every((key) => left[key] === right[key]);
}
