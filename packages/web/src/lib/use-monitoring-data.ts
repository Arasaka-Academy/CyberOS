/**
 * [INPUT]: 选定的监控范围、快照和增量事件。
 * [OUTPUT]: 监控概览、图表数据、加载状态和手动刷新。
 * [POS]: 监控面板独立的请求与可见性生命周期。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { getMonitoringOverview, queryMonitoringMetrics, type MonitoringOverview, type MonitoringQueryResponse } from "../api.js";
import { hasSequenceGap, mergeMonitoringOverview, mergeMonitoringSamples, parseMonitoringEvent } from "./monitoring-stream.js";
import { toErrorMessage } from "./format.js";

export const RANGE_OPTIONS = [
  { id: "1h", durationMs: 60 * 60_000 },
  { id: "6h", durationMs: 6 * 60 * 60_000 },
  { id: "24h", durationMs: 24 * 60 * 60_000 },
  { id: "7d", durationMs: 7 * 24 * 60 * 60_000 },
  { id: "30d", durationMs: 30 * 24 * 60 * 60_000 },
  { id: "1y", durationMs: 365 * 24 * 60 * 60_000 }
] as const;

type MonitoringRange = (typeof RANGE_OPTIONS)[number]["id"];

const QUERY_SELECTORS = [
  { metric: "cyberos_host_cpu_usage_ratio" },
  { metric: "cyberos_host_load1" },
  { metric: "cyberos_host_memory_used_bytes" },
  { metric: "cyberos_host_memory_total_bytes" },
  { metric: "cyberos_host_network_receive_bytes_total", transform: "rate" as const },
  { metric: "cyberos_host_network_transmit_bytes_total", transform: "rate" as const },
  { metric: "cyberos_host_disk_read_bytes_total", transform: "rate" as const },
  { metric: "cyberos_host_disk_written_bytes_total", transform: "rate" as const },
  { metric: "cyberos_host_filesystem_available_bytes" },
  { metric: "cyberos_host_filesystem_size_bytes" },
  { metric: "cyberos_host_temperature_celsius" },
  { metric: "cyberos_queue_depth" }
];

export function useMonitoringData() {
  const [range, setRange] = useState<MonitoringRange>("1h");
  const [overview, setOverview] = useState<MonitoringOverview | null>(null);
  const [query, setQuery] = useState<MonitoringQueryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const rangeConfig = RANGE_OPTIONS.find((option) => option.id === range)!;
  const refreshRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const rangeDurationRef = useRef(rangeConfig.durationMs);

  const refresh = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setRefreshing(true);
    const end = new Date();
    const start = new Date(end.getTime() - rangeConfig.durationMs);
    try {
      const [overviewResult, queryResult] = await Promise.allSettled([
        getMonitoringOverview(),
        queryMonitoringMetrics({
          start: start.toISOString(),
          end: end.toISOString(),
          maxPoints: 720,
          selectors: QUERY_SELECTORS
        })
      ]);
      if (currentRequest !== requestId.current) return;
      if (overviewResult.status === "fulfilled") setOverview(overviewResult.value);
      if (queryResult.status === "fulfilled") setQuery(queryResult.value);
      const nextError = overviewResult.status === "rejected"
        ? overviewResult.reason
        : queryResult.status === "rejected"
          ? queryResult.reason
          : null;
      setError(nextError === null ? null : toErrorMessage(nextError));
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [rangeConfig.durationMs]);

  refreshRef.current = refresh;
  rangeDurationRef.current = rangeConfig.durationMs;

  useEffect(() => {
    void refresh();
    return () => { requestId.current += 1; };
  }, [refresh]);

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    let connected = false;
    const sequences: Partial<Record<"monitor" | "alerter", number>> = {};
    let source: EventSource | null = null;
    const open = () => {
      if (document.visibilityState !== "visible" || source) return;
      const stream = new EventSource("/api/monitoring/events");
      source = stream;
      const receive = (event: Event) => {
        if (source !== stream) return;
        const parsed = parseMonitoringEvent(event);
        if (!parsed) return;
        if (event.type === "monitoring.status" && parsed.type === "status") {
          const status = parsed.status === "ready" || parsed.status === "disabled" || parsed.status === "degraded"
            ? parsed.status : "unavailable";
          setOverview(current => current ? { ...current, status } : current);
          return;
        }
        if (!(event.type === "monitoring.samples" && parsed.type === "samples")
          && !(event.type === "monitoring.alerts" && parsed.type === "alert_summary")) return;
        if (hasSequenceGap(sequences, parsed.source, parsed.sequence)) {
          void refreshRef.current();
          return;
        }
        if (parsed.type === "samples") {
          setQuery(current => current ? mergeMonitoringSamples(current, parsed, rangeDurationRef.current) : current);
          setOverview(current => current ? mergeMonitoringOverview(current, parsed) : current);
        } else {
          setOverview(current => current ? { ...current, alerts: parsed.summary } : current);
        }
      };
      for (const event of ["monitoring.samples", "monitoring.alerts", "monitoring.status"]) {
        stream.addEventListener(event, receive);
      }
      stream.onopen = () => {
        if (source !== stream) return;
        setError(null);
        if (connected) void refreshRef.current();
        connected = true;
      };
      stream.onerror = () => {
        if (source === stream) setError("Monitoring event stream disconnected");
      };
    };
    const close = () => {
      source?.close();
      source = null;
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") open();
      else close();
    };
    open();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      close();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);
  return { range, setRange, overview, query, loading, refreshing, error, refresh };
}
