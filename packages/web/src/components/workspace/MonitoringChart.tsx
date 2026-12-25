/**
 * [INPUT]: 监控时间序列、数值单位与语言。
 * [OUTPUT]: 按时间戳合并并展示监控曲线。
 * [POS]: 图表格式化和渲染，保留空样本断线。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { SectionHeader } from "@cyberos/ui";
import { Activity } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MonitoringQueryResponse } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

export type QuerySeries = MonitoringQueryResponse["series"][number];
const CHART_COLORS = [
  "var(--accent-soft-text)",
  "var(--success-text)",
  "var(--warning-text)",
  "var(--danger-text)",
  "var(--muted)"
];

export function MonitoringChart({
  title,
  description,
  series,
  locale,
  valueKind
}: {
  title: string;
  description: string;
  series: QuerySeries[];
  locale: SupportedLocale;
  valueKind: "cpu" | "bytes" | "rate" | "temperature";
}) {
  const { t } = useTranslation();
  const definitions = series.map((item, index) => ({
    item,
    key: `value${index}`,
    label: seriesLabel(item, t)
  }));
  const data = mergeMonitoringSeries(definitions, locale, valueKind);
  return (
    <section className="management-section monitoring-chart-section">
      <SectionHeader className="management-section-header" title={title} description={description} />
      <div className="monitoring-chart" aria-label={title}>
        {data.some((row) => definitions.some((definition) => row[definition.key] !== null && row[definition.key] !== undefined)) ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--line-soft)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted-2)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={28} />
              <YAxis tickFormatter={(value) => shortValue(Number(value), locale, valueKind)} tick={{ fill: "var(--muted-2)", fontSize: 10 }} tickLine={false} axisLine={false} width={48} />
              <Tooltip
                contentStyle={{ background: "var(--modal-bg)", border: "1px solid var(--line)", borderRadius: 5, color: "var(--text)", fontSize: 11 }}
                labelStyle={{ color: "var(--muted)", marginBottom: 4 }}
                formatter={(value, name) => [formatChartValue(Number(value), locale, valueKind), String(name)]}
              />
              {definitions.map((definition, index) => (
                <Line
                  key={definition.key}
                  type="linear"
                  dataKey={definition.key}
                  name={definition.label}
                  connectNulls={false}
                  dot={false}
                  stroke={CHART_COLORS[index % CHART_COLORS.length] ?? "var(--accent-soft-text)"}
                  strokeWidth={1.8}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="monitoring-chart-empty"><Activity aria-hidden="true" size={18} /><span>{t("workspace.monitoring.noData")}</span></div>
        )}
      </div>
      <div className="monitoring-chart-legend" aria-hidden="true">
        {definitions.slice(0, 8).map((definition, index) => (
          <span key={definition.key}><i style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />{definition.label}</span>
        ))}
      </div>
    </section>
  );
}

export function mergeMonitoringSeries(
  definitions: Array<{ item: QuerySeries; key: string; label: string }>,
  locale: SupportedLocale,
  valueKind: "cpu" | "bytes" | "rate" | "temperature"
): Array<Record<string, string | number | null>> {
  const formatter = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const rows = new Map<string, Record<string, string | number | null>>();
  for (const definition of definitions) {
    for (const point of definition.item.points) {
      const row = rows.get(point.timestamp) ?? {
        timestamp: point.timestamp,
        label: formatter.format(new Date(point.timestamp))
      };
      row[definition.key] = point.value === null
        ? null
        : valueKind === "cpu" && definition.item.metric === "cyberos_host_cpu_usage_ratio"
          ? point.value * 100
          : point.value;
      rows.set(point.timestamp, row);
    }
  }
  return [...rows.values()].sort((left, right) => String(left.timestamp).localeCompare(String(right.timestamp)));
}

function seriesLabel(series: QuerySeries, t: (key: string) => unknown): string {
  const direction = series.metric.includes("receive") || series.metric.includes("read_") ? t("workspace.monitoring.series.read")
    : series.metric.includes("transmit") || series.metric.includes("written") ? t("workspace.monitoring.series.write")
      : series.metric.includes("cpu_usage") ? t("workspace.monitoring.metrics.cpu")
        : series.metric.includes("load1") ? t("workspace.monitoring.overview.load1")
          : series.metric.includes("memory_used") ? t("workspace.monitoring.series.used")
            : series.metric.includes("memory_total") ? t("workspace.monitoring.series.total")
              : t("workspace.monitoring.series.value");
  const labels = Object.values(series.labels);
  return labels.length ? `${direction} · ${labels.join(" · ")}` : String(direction);
}

function formatChartValue(value: number, locale: SupportedLocale, kind: "cpu" | "bytes" | "rate" | "temperature"): string {
  if (kind === "bytes") return formatBytes(value, locale);
  if (kind === "rate") return `${formatBytes(value, locale)}/s`;
  if (kind === "temperature") return `${formatLocaleNumber(value, locale, { maximumFractionDigits: 1 })} °C`;
  return `${formatLocaleNumber(value, locale, { maximumFractionDigits: 2 })}${value > 10 ? "%" : ""}`;
}

function shortValue(value: number, locale: SupportedLocale, kind: "cpu" | "bytes" | "rate" | "temperature"): string {
  if (kind === "bytes" || kind === "rate") return formatBytes(value, locale);
  if (kind === "temperature") return `${formatLocaleNumber(value, locale, { maximumFractionDigits: 0 })}°`;
  return formatLocaleNumber(value, locale, { maximumFractionDigits: 1 });
}
