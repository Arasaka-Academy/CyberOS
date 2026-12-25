/**
 * [INPUT]: 本地化、监控数据与仪表盘布局。
 * [OUTPUT]: 监控概览、规则与事件页。
 * [POS]: 监控面板视图，流订阅和增量数据独立维护。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, SectionHeader, StatusBadge } from "@cyberos/ui";
import { useMemo, useState, type ReactNode } from "react";
import type { MonitoringOverview } from "../../api.js";
import { RANGE_OPTIONS, useMonitoringData } from "../../lib/use-monitoring-data.js";
import { MonitoringChart, type QuerySeries } from "./MonitoringChart.js";
export { mergeMonitoringSeries } from "./MonitoringChart.js";
export { mergeMonitoringSamples } from "../../lib/monitoring-stream.js";
import { useTranslation } from "react-i18next";
import {
  Activity,
  Clock3,
  Cpu,
  Database,
  HardDrive,
  LoaderCircle,
  MemoryStick,
  Network,
  Server
} from "lucide-react";
import { formatBytes, formatLocaleNumber, formatRelativeTime } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import {
  ManagementDashboardControls,
  ManagementDashboardGrid,
  useManagementDashboard
} from "./ManagementDashboard.js";
import { PanelHeader, PanelHeaderActions } from "./PanelHeader.js";
import { ManagementRefreshAction } from "./ManagementWidgets.js";
import { MonitoringAlertsView } from "./MonitoringAlertsView.js";

export function MonitoringPanel({
  locale,
  visible = true
}: {
  locale: SupportedLocale;
  visible?: boolean;
}) {
  return visible ? <MonitoringPanelContent locale={locale} /> : null;
}

function MonitoringPanelContent({ locale }: { locale: SupportedLocale }) {
  const { t } = useTranslation();
  const dashboard = useManagementDashboard("monitoring");
  const [view, setView] = useState<"overview" | "rules" | "incidents">("overview");
  const { range, setRange, overview, query, loading, refreshing, error, refresh } = useMonitoringData();
  const dashboardItems = useMemo(() => {
    const series = query?.series ?? [];
    const cpuSeries = selectSeries(series, ["cyberos_host_cpu_usage_ratio", "cyberos_host_load1"]);
    const memorySeries = selectSeries(series, ["cyberos_host_memory_used_bytes", "cyberos_host_memory_total_bytes"]);
    const networkSeries = selectSeries(series, ["cyberos_host_network_receive_bytes_total", "cyberos_host_network_transmit_bytes_total"]);
    const diskSeries = selectSeries(series, ["cyberos_host_disk_read_bytes_total", "cyberos_host_disk_written_bytes_total"]);
    const temperatureSeries = selectSeries(series, ["cyberos_host_temperature_celsius"]);
    const currentCpu = latest(overview, "cyberos_host_cpu_usage_ratio");
    const memoryUsed = latest(overview, "cyberos_host_memory_used_bytes");
    const memoryTotal = latest(overview, "cyberos_host_memory_total_bytes");
    const memoryRatio = memoryUsed !== null && memoryTotal ? memoryUsed / memoryTotal : null;
    const networkRate = latestSeriesSum(networkSeries);
    const diskRate = latestSeriesSum(diskSeries);
    return [
      {
        id: "overview",
        title: String(t("workspace.monitoring.title")),
        content: <MonitoringOverviewCard overview={overview} locale={locale} />
      },
      metricItem("metric-cpu", String(t("workspace.monitoring.metrics.cpu")), formatPercent(currentCpu, locale), String(t("workspace.monitoring.metrics.current")), Cpu),
      metricItem("metric-memory", String(t("workspace.monitoring.metrics.memory")), formatPercent(memoryRatio, locale), memoryUsed === null ? "-" : formatBytes(memoryUsed, locale), MemoryStick),
      metricItem("metric-network", String(t("workspace.monitoring.metrics.network")), formatRate(networkRate, locale), String(t("workspace.monitoring.metrics.aggregate")), Network),
      metricItem("metric-storage", String(t("workspace.monitoring.metrics.disk")), formatRate(diskRate, locale), String(t("workspace.monitoring.metrics.aggregate")), HardDrive),
      {
        id: "cpu",
        title: String(t("workspace.monitoring.charts.cpu")),
        content: <MonitoringChart title={String(t("workspace.monitoring.charts.cpu"))} description={String(t("workspace.monitoring.charts.cpuDescription"))} series={cpuSeries} locale={locale} valueKind="cpu" />
      },
      {
        id: "memory",
        title: String(t("workspace.monitoring.charts.memory")),
        content: <MonitoringChart title={String(t("workspace.monitoring.charts.memory"))} description={String(t("workspace.monitoring.charts.memoryDescription"))} series={memorySeries} locale={locale} valueKind="bytes" />
      },
      {
        id: "network",
        title: String(t("workspace.monitoring.charts.network")),
        content: <MonitoringChart title={String(t("workspace.monitoring.charts.network"))} description={String(t("workspace.monitoring.charts.networkDescription"))} series={networkSeries} locale={locale} valueKind="rate" />
      },
      {
        id: "disk",
        title: String(t("workspace.monitoring.charts.disk")),
        content: <MonitoringChart title={String(t("workspace.monitoring.charts.disk"))} description={String(t("workspace.monitoring.charts.diskDescription"))} series={diskSeries} locale={locale} valueKind="rate" />
      },
      {
        id: "capacity",
        title: String(t("workspace.monitoring.capacity.title")),
        content: <CapacityPanel overview={overview} locale={locale} />
      },
      {
        id: "temperature",
        title: String(t("workspace.monitoring.charts.temperature")),
        content: <MonitoringChart title={String(t("workspace.monitoring.charts.temperature"))} description={String(t("workspace.monitoring.charts.temperatureDescription"))} series={temperatureSeries} locale={locale} valueKind="temperature" />
      },
      {
        id: "services",
        title: String(t("workspace.monitoring.services.title")),
        content: <ServicesPanel overview={overview} locale={locale} />
      }
    ];
  }, [query, overview, t, locale]);

  const unavailable = error && !overview;
  const initial = loading && !overview;
  const disabled = overview?.status === "disabled";
  const starting = overview?.status === "starting";
  const noticeDetail = error
    ? t("workspace.monitoring.states.partialError")
    : overview?.status === "degraded"
      ? t("workspace.monitoring.states.degradedDetail")
      : t("workspace.monitoring.states.unavailableDetail");

  return (
    <section className="workspace-management monitoring-panel" aria-label={t("workspace.monitoring.title")}>
      <PanelHeader
        icon={<Activity aria-hidden="true" size={20} />}
        title={t("workspace.monitoring.title")}
        subtitle={t("workspace.monitoring.description")}
        actions={<PanelHeaderActions label={t("workspace.monitoring.actions")}>
          <ManagementDashboardControls dashboard={dashboard} disabled={initial || disabled || starting} />
          <ManagementRefreshAction loading={refreshing} onRefresh={() => void refresh()} />
        </PanelHeaderActions>}
      />

      <nav className="view-tabs monitoring-view-tabs" role="tablist" aria-label={t("workspace.monitoring.tabs.label")}>
        {(["overview", "rules", "incidents"] as const).map((tab) => (
          <UiButton variant="ghost"
            key={tab}
            type="button"
            role="tab"
            aria-selected={view === tab}
            onClick={() => setView(tab)}
          >
            {t(`workspace.monitoring.tabs.${tab}`)}
            {tab === "incidents" && overview?.alerts?.unreadCount ? (
              <span className="view-tab-badge is-alert" aria-label={t("workspace.monitoring.alerts.unread", { count: overview.alerts.unreadCount })}>
                {overview.alerts.unreadCount > 99 ? "99+" : overview.alerts.unreadCount}
              </span>
            ) : null}
          </UiButton>
        ))}
      </nav>

      {view === "overview" ? <div className="monitoring-overview-stage">
        <div className="monitoring-toolbar" role="toolbar" aria-label={t("workspace.monitoring.range.label")}>
          <div className="monitoring-toolbar-context">
            <div className="monitoring-toolbar-selection">
              <Clock3 aria-hidden="true" size={15} />
              <span>{t("workspace.monitoring.range.label")}</span>
              <strong>{t(`workspace.monitoring.range.${range}`)}</strong>
            </div>
            {overview ? <MonitoringStatus status={overview.status} sampledAt={overview.sampledAt} locale={locale} /> : null}
          </div>
          <div className="monitoring-range-wrap">
            <div className="monitoring-range" role="group" aria-label={t("workspace.monitoring.range.label")}>
              {RANGE_OPTIONS.map((option) => (
                <UiButton variant="ghost"
                  key={option.id}
                  type="button"
                  className={range === option.id ? "is-active" : ""}
                  aria-pressed={range === option.id}
                  onClick={() => setRange(option.id)}
                >
                  {t(`workspace.monitoring.range.${option.id}`)}
                </UiButton>
              ))}
            </div>
          </div>
        </div>

        {unavailable ? (
          <MonitoringState icon={<Server size={26} />} state="offline" title={t("workspace.monitoring.states.unavailable")} detail={t("workspace.monitoring.states.unavailableDetail")} />
        ) : disabled ? (
          <MonitoringState icon={<Activity size={26} />} state="disabled" title={t("workspace.monitoring.states.disabled")} detail={t("workspace.monitoring.states.disabledDetail")} />
        ) : starting ? (
          <MonitoringState icon={<LoaderCircle className="is-spinning" size={26} />} state="starting" title={t("workspace.monitoring.states.starting")} detail={t("workspace.monitoring.states.startingDetail")} />
        ) : (
          <div className="management-body monitoring-body">
            {overview?.status === "degraded" || overview?.status === "unavailable" || error ? (
              <div className="monitoring-notice" data-state={overview?.status ?? "unavailable"} role="status">
                <Activity aria-hidden="true" size={16} />
                <span>{noticeDetail}</span>
              </div>
            ) : null}
            <ManagementDashboardGrid dashboard={dashboard} items={dashboardItems} loading={initial} />
          </div>
        )}
      </div> : <MonitoringAlertsView view={view} locale={locale} />}
    </section>
  );
}

function MonitoringOverviewCard({ overview, locale }: { overview: MonitoringOverview | null; locale: SupportedLocale }) {
  const { t } = useTranslation();
  const load = ["cyberos_host_load1", "cyberos_host_load5", "cyberos_host_load15"]
    .map((metric) => latest(overview, metric))
    .map((value) => value === null ? "-" : formatLocaleNumber(value, locale, { maximumFractionDigits: 2 }))
    .join(" / ");
  const queues = latestValues(overview, "cyberos_queue_depth").reduce((total, value) => total + value.value, 0);
  const issues = latestValues(overview, "cyberos_health_problem_count").reduce((total, value) => total + value.value, 0);
  return (
    <section className="management-command-panel monitoring-overview">
      <div className="management-emblem" aria-hidden="true"><Activity size={31} /></div>
      <div className="management-command-copy">
        <div>
          <StatusBadge className="management-status-pill" data-state={statusTone(overview?.status)}>
            {t(`workspace.monitoring.states.${overview?.status ?? "starting"}`)}
          </StatusBadge>
          <h3>{t("workspace.monitoring.overview.title")}</h3>
          <p>{t("workspace.monitoring.overview.detail")}</p>
        </div>
        <dl className="management-fact-list">
          <div><dt>{t("workspace.monitoring.overview.load")}</dt><dd>{load}</dd></div>
          <div><dt>{t("workspace.monitoring.overview.queues")}</dt><dd>{formatLocaleNumber(queues, locale)}</dd></div>
          <div><dt>{t("workspace.monitoring.overview.issues")}</dt><dd>{formatLocaleNumber(issues, locale)}</dd></div>
          <div><dt>{t("workspace.monitoring.overview.database")}</dt><dd>{overview ? formatBytes(overview.retention.databaseBytes, locale) : "-"}</dd></div>
        </dl>
      </div>
    </section>
  );
}

function CapacityPanel({ overview, locale }: { overview: MonitoringOverview | null; locale: SupportedLocale }) {
  const { t } = useTranslation();
  const totals = latestValues(overview, "cyberos_host_filesystem_size_bytes");
  const available = new Map(latestValues(overview, "cyberos_host_filesystem_available_bytes")
    .map((value) => [value.labels.filesystem, value.value]));
  return (
    <section className="management-section monitoring-resource-section">
      <SectionHeader className="management-section-header" title={t("workspace.monitoring.capacity.title")} description={t("workspace.monitoring.capacity.description")} />
      <div className="management-resource-list">
        {totals.length ? totals.map((total) => {
          const free = available.get(total.labels.filesystem ?? "") ?? 0;
          const used = Math.max(0, total.value - free);
          const ratio = total.value > 0 ? used / total.value : 0;
          return (
            <div key={total.labels.filesystem} className="monitoring-capacity-row">
              <div><strong>{filesystemLabel(total.labels.filesystem ?? "", t)}</strong><span>{formatBytes(used, locale)} / {formatBytes(total.value, locale)}</span></div>
              <div className="monitoring-capacity-track"><span style={{ width: `${Math.min(100, ratio * 100)}%` }} /></div>
              <small>{formatPercent(ratio, locale)}</small>
            </div>
          );
        }) : <div className="monitoring-inline-empty">{t("workspace.monitoring.noData")}</div>}
      </div>
    </section>
  );
}

function ServicesPanel({ overview, locale }: { overview: MonitoringOverview | null; locale: SupportedLocale }) {
  const { t } = useTranslation();
  const services = latestValues(overview, "cyberos_systemd_unit_active");
  return (
    <section className="management-section monitoring-services-section">
      <SectionHeader className="management-section-header" title={t("workspace.monitoring.services.title")} description={t("workspace.monitoring.services.description")} />
      <div className="monitoring-service-grid">
        {services.map((service) => (
          <div key={service.labels.unit} className="monitoring-service-row">
            <Server aria-hidden="true" size={15} />
            <span>{shortUnit(service.labels.unit ?? "")}</span>
            <strong data-state={service.value === 1 ? "ready" : "offline"}>{service.value === 1 ? t("workspace.monitoring.services.active") : t("workspace.monitoring.services.inactive")}</strong>
          </div>
        ))}
        {(overview?.collectors ?? []).map((collector) => (
          <div key={`collector:${collector.collector}`} className="monitoring-service-row">
            <Database aria-hidden="true" size={15} />
            <span>{t("workspace.monitoring.services.collector", { name: collector.collector })}</span>
            <strong data-state={collector.state === "ready" || collector.state === "unsupported" ? "ready" : "offline"}>
              {t(`workspace.monitoring.collectorStates.${collector.state}`)}
            </strong>
            <small>{collector.lastSuccessAt ? formatRelativeTime(collector.lastSuccessAt, locale) : "-"}</small>
          </div>
        ))}
        {!services.length && !overview?.collectors.length ? <div className="monitoring-inline-empty">{t("workspace.monitoring.noData")}</div> : null}
      </div>
    </section>
  );
}

function MonitoringStatus({ status, sampledAt, locale }: { status: MonitoringOverview["status"]; sampledAt: string; locale: SupportedLocale }) {
  const { t } = useTranslation();
  return <span className="monitoring-live-status" data-state={statusTone(status)}><i />{t(`workspace.monitoring.states.${status}`)} · {formatRelativeTime(sampledAt, locale)}</span>;
}

function MonitoringState({ icon, state, title, detail }: { icon: ReactNode; state: string; title: ReactNode; detail: ReactNode }) {
  return <div className="monitoring-state" data-state={state} role="status">{icon}<strong>{title}</strong><p>{detail}</p></div>;
}

function metricItem(
  id: string,
  label: string,
  value: string,
  detail: string,
  Icon: typeof Cpu
) {
  return {
    id,
    title: label,
    content: <article className="ui-card management-metric"><Icon aria-hidden="true" size={18} /><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>
  };
}

function selectSeries(series: QuerySeries[], metrics: string[]): QuerySeries[] {
  const selected = new Set(metrics);
  return series.filter((item) => selected.has(item.metric));
}

function latest(overview: MonitoringOverview | null, metric: string): number | null {
  return latestValues(overview, metric)[0]?.value ?? null;
}

function latestValues(overview: MonitoringOverview | null, metric: string) {
  return overview?.latest.filter((item) => item.metric === metric) ?? [];
}

function latestSeriesSum(series: QuerySeries[]): number | null {
  const values = series.flatMap((item) => {
    const value = [...item.points].reverse().find((point) => point.value !== null)?.value;
    return value === null || value === undefined ? [] : [value];
  });
  return values.length ? values.reduce((total, value) => total + value, 0) : null;
}

function formatPercent(value: number | null, locale: SupportedLocale): string {
  return value === null ? "-" : `${formatLocaleNumber(value * 100, locale, { maximumFractionDigits: 1 })}%`;
}

function formatRate(value: number | null, locale: SupportedLocale): string {
  return value === null ? "-" : `${formatBytes(value, locale)}/s`;
}

function statusTone(status: MonitoringOverview["status"] | undefined): "ready" | "warning" | "offline" | "neutral" {
  if (status === "ready") return "ready";
  if (status === "degraded") return "warning";
  if (status === "unavailable") return "offline";
  return "neutral";
}

function filesystemLabel(value: string, t: (key: string) => unknown): string {
  if (value === "state") return String(t("workspace.monitoring.capacity.state"));
  return value.startsWith("nas:") ? `${t("workspace.monitoring.capacity.nas")} · ${value.slice(4)}` : value;
}

function shortUnit(value: string): string {
  return value.replace(/^cyberos-/u, "").replace(/\.service$/u, "");
}
