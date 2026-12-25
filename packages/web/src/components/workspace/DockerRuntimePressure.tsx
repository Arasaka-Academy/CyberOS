/**
 * [INPUT]: Docker 摘要与压力历史。
 * [OUTPUT]: CPU、内存和资源能力图表。
 * [POS]: Docker 资源小组件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { SectionHeader } from "@cyberos/ui";
import { Activity, Cpu } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DockerSummary } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { DockerResourceStatus } from "./DockerResourceStatus.js";
import type { Translate } from "./ManagementWidgets.js";
import { type DockerPressurePoint, formatPercent, pressureTone } from "./docker-presentation.js";

export function DockerRuntimePressure({
  summary,
  history,
  locale,
  t
}: {
  summary: DockerSummary | null;
  history: DockerPressurePoint[];
  locale: SupportedLocale;
  t: Translate;
}) {
  const metrics = summary?.metrics;
  const current = history[history.length - 1];
  const cpu = typeof metrics?.cpuPercent === "number" ? metrics.cpuPercent : current?.cpu ?? null;
  const memory = typeof metrics?.memoryPercent === "number" ? metrics.memoryPercent : current?.memory ?? null;
  const chartData = history.map((point) => ({
    ...point,
    label: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(point.timestamp)
  }));
  const memoryDetail = metrics?.memoryUsageBytes == null
    ? String(t("common.dash"))
    : `${formatBytes(metrics.memoryUsageBytes, locale)}${metrics.memoryLimitBytes ? ` / ${formatBytes(metrics.memoryLimitBytes, locale)}` : ""}`;

  return (
    <section className="management-section docker-pressure-section">
      <SectionHeader className="management-section-header"
        title={String(t("workspace.management.docker.pressureTitle"))}
        description={String(t("workspace.management.docker.pressureDescription"))}
      />
      <div className="docker-pressure-body">
        <DockerResourceStatus capabilities={summary?.engine.resourceCapabilities} />
        <div className="docker-pressure-stat-grid">
          <div className="docker-pressure-stat" data-state={pressureTone(cpu)}>
            <div><Cpu aria-hidden="true" size={15} /><span>{String(t("workspace.management.docker.pressureCpu"))}</span></div>
            <strong>{formatPercent(cpu, locale)}</strong>
            <small>{String(t("workspace.management.docker.pressureLive"))}</small>
          </div>
          <div className="docker-pressure-stat" data-state={pressureTone(memory)}>
            <div><Activity aria-hidden="true" size={15} /><span>{String(t("workspace.management.docker.pressureMemory"))}</span></div>
            <strong>{formatPercent(memory, locale)}</strong>
            <small>{memoryDetail}</small>
          </div>
        </div>
        <div className="docker-pressure-chart" aria-label={String(t("workspace.management.docker.pressureChartLabel"))}>
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="dockerPressureCpu" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-soft-text)" stopOpacity={0.42} />
                    <stop offset="100%" stopColor="var(--accent-soft-text)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="dockerPressureMemory" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--warning-text)" stopOpacity={0.34} />
                    <stop offset="100%" stopColor="var(--warning-text)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line-soft)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--muted-2)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={{ fill: "var(--muted-2)", fontSize: 10 }} tickLine={false} axisLine={false} width={38} />
                <Tooltip
                  contentStyle={{ background: "var(--modal-bg)", border: "1px solid var(--line)", borderRadius: 5, color: "var(--text)", fontSize: 11 }}
                  labelStyle={{ color: "var(--muted)", marginBottom: 4 }}
                  formatter={(value, name) => [
                    `${formatLocaleNumber(Number(value), locale, { maximumFractionDigits: 1 })}%`,
                    name === "cpu" ? String(t("workspace.management.docker.pressureCpu")) : String(t("workspace.management.docker.pressureMemory"))
                  ]}
                />
                <Area type="monotone" dataKey="cpu" name="cpu" connectNulls stroke="var(--accent-soft-text)" strokeWidth={2} fill="url(#dockerPressureCpu)" isAnimationActive={false} />
                <Area type="monotone" dataKey="memory" name="memory" connectNulls stroke="var(--warning-text)" strokeWidth={2} fill="url(#dockerPressureMemory)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="docker-pressure-empty">
              <Activity aria-hidden="true" size={18} />
              <span>{String(t("workspace.management.docker.pressureWaiting"))}</span>
            </div>
          )}
        </div>
        <div className="docker-pressure-legend" aria-hidden="true">
          <span><i data-tone="cpu" />{String(t("workspace.management.docker.pressureCpu"))}</span>
          <span><i data-tone="memory" />{String(t("workspace.management.docker.pressureMemory"))}</span>
          <small>{String(t("workspace.management.docker.pressureWindow", { count: history.length }))}</small>
        </div>
      </div>
    </section>
  );
}
