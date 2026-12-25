/**
 * [INPUT]: 存储池、磁盘和 SMART 摘要。
 * [OUTPUT]: 存储健康、存储池使用率与磁盘容量图表。
 * [POS]: 存储概览、池详情和磁盘明细共用的图表。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { CircleAlert, CircleCheck, Database, HardDrive } from "lucide-react";
import { ResponsiveContainer, Tooltip, PolarAngleAxis, RadialBar, RadialBarChart } from "recharts";
import type { StorageSummary } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { type Translate } from "./ManagementWidgets.js";
import {
  type GaugeTone,
  type StorageDisk,
  type SystemStoragePool,
  type DiskCapacityUsage,
  clampStorageRatio,
  storageHealthColor,
  formatRatioPercent,
  storagePoolTone,
  storagePoolStatusLabel,
  smartGaugeTone,
  smartHealthLabel,
  formatCapacityPercent,
  usageGaugeTone
} from "./storage-presentation.js";

export function StoragePoolUsageChart({
  pool,
  locale,
  t
}: {
  pool: SystemStoragePool;
  locale: SupportedLocale;
  t: Translate;
}) {
  const ratio = pool.usedPercent ?? (
    pool.totalBytes !== null && pool.totalBytes > 0 && pool.usedBytes !== null
      ? clampStorageRatio(pool.usedBytes / pool.totalBytes)
      : null
  );
  const value = ratio === null ? 0 : ratio * 100;
  const tone = usageGaugeTone(ratio);
  const chartData = [{ name: t("workspace.management.storage.capacityUsedLabel"), value, fill: storageHealthColor(tone) }];

  return (
    <div className="storage-pool-usage-chart" aria-label={t("workspace.management.storage.capacityChartLabel")}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius="68%"
          outerRadius="92%"
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar
            dataKey="value"
            background={{ fill: "var(--surface)" }}
            cornerRadius={6}
            isAnimationActive={false}
          />
          <Tooltip
            contentStyle={{ background: "var(--modal-bg)", border: "1px solid var(--line)", borderRadius: 5, color: "var(--text)", fontSize: 11 }}
            formatter={(nextValue) => [`${formatLocaleNumber(Number(nextValue), locale, { maximumFractionDigits: 1 })}%`, t("workspace.management.storage.capacityUsedLabel")]}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="storage-pool-usage-center">
        <strong>{ratio === null ? t("common.dash") : `${formatLocaleNumber(value, locale, { maximumFractionDigits: 1 })}%`}</strong>
        <span>{t("workspace.management.storage.capacityUsedLabel")}</span>
      </div>
    </div>
  );
}

export function SmartStatusChart({
  health,
  t,
  detail = false
}: {
  health: StorageDisk["smart"]["health"];
  t: Translate;
  detail?: boolean;
}) {
  const tone = smartGaugeTone(health);
  const StatusIcon = health === "passed" ? CircleCheck : health === "failed" || health === "error" ? CircleAlert : HardDrive;
  const label = smartHealthLabel(health, t);
  const chartData = [{ name: label, value: 100, fill: storageHealthColor(tone) }];

  return (
    <div
      className={`storage-smart-status-chart${detail ? " is-detail" : ""}`}
      data-state={tone}
      role="img"
      aria-label={label}
      data-tooltip={label}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius="72%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar dataKey="value" cornerRadius={8} isAnimationActive={false} />
        </RadialBarChart>
      </ResponsiveContainer>
      <StatusIcon aria-hidden="true" size={detail ? 22 : 16} />
    </div>
  );
}

export function DiskCapacityChart({
  usage,
  locale,
  t
}: {
  usage: DiskCapacityUsage;
  locale: SupportedLocale;
  t: Translate;
}) {
  const value = usage.ratio === null ? 0 : usage.ratio * 100;
  const tone = usageGaugeTone(usage.ratio);
  const chartData = [{ name: t("workspace.management.storage.diskCapacityUsed"), value, fill: storageHealthColor(tone, "var(--accent-soft-text)") }];

  return (
    <div className="storage-disk-capacity-chart" aria-label={t("workspace.management.storage.diskCapacityChartLabel")}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius="68%"
          outerRadius="94%"
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar
            dataKey="value"
            background={{ fill: "var(--surface)" }}
            cornerRadius={7}
            isAnimationActive={false}
          />
          {usage.ratio !== null ? (
            <Tooltip
              contentStyle={{ background: "var(--modal-bg)", border: "1px solid var(--line)", borderRadius: 5, color: "var(--text)", fontSize: 11 }}
              formatter={(nextValue) => [formatCapacityPercent(Number(nextValue), locale), t("workspace.management.storage.diskCapacityUsed")]}
            />
          ) : null}
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="storage-disk-capacity-center">
        <strong>{usage.ratio === null ? t("common.dash") : formatCapacityPercent(value, locale)}</strong>
        <span>{t("workspace.management.storage.capacityUsedLabel")}</span>
      </div>
    </div>
  );
}

export function StorageHealthCharts({
  summary,
  locale,
  t
}: {
  summary: StorageSummary | null;
  locale: SupportedLocale;
  t: Translate;
}) {
  const metrics = summary?.metrics;
  const total = metrics?.totalBytes ?? null;
  const used = metrics?.usedBytes ?? null;
  const disks = metrics?.disks ?? 0;
  const smartPassed = metrics?.smartPassed ?? 0;
  const smartFailed = metrics?.smartFailed ?? 0;
  const reportedSmartUnknown = metrics?.smartUnknown ?? 0;
  const pools = summary?.pools ?? [];
  const readyPools = pools.filter((pool) => pool.status === "ready").length;
  const capacityRatio = total !== null && total > 0 && used !== null ? clampStorageRatio(used / total) : null;
  const capacityPercent = capacityRatio === null ? 0 : capacityRatio * 100;
  const capacityTone = usageGaugeTone(capacityRatio);
  const capacityData = [{
    name: t("workspace.management.storage.gauges.capacity"),
    value: capacityPercent,
    fill: storageHealthColor(capacityTone, "var(--accent-soft-text)")
  }];
  const smartTotal = Math.max(disks, smartPassed + smartFailed + reportedSmartUnknown);
  const smartUnknown = Math.max(reportedSmartUnknown, smartTotal - smartPassed - smartFailed);
  const smartRatio = smartTotal > 0 ? clampStorageRatio(smartPassed / smartTotal) : null;
  const smartTone: GaugeTone = smartTotal === 0
    ? "neutral"
    : smartFailed > 0
      ? "danger"
      : smartUnknown > 0
        ? "warning"
        : "ready";
  const poolTone: GaugeTone = pools.length === 0
    ? "neutral"
    : pools.some((pool) => pool.status === "offline")
      ? "danger"
      : readyPools === pools.length
        ? "ready"
        : "warning";
  const capacityDisplay = capacityRatio === null || used === null || total === null
    ? t("common.dash")
    : `${formatBytes(used, locale)} / ${formatBytes(total, locale)}`;
  const smartDisplay = `${formatLocaleNumber(smartPassed, locale)} / ${formatLocaleNumber(smartTotal, locale)}`;
  const poolDisplay = `${formatLocaleNumber(readyPools, locale)} / ${formatLocaleNumber(pools.length, locale)}`;

  return (
    <div className="storage-health-chart">
      <div className="storage-health-plot-grid">
        <article className="storage-health-plot storage-health-capacity" data-kind="capacity" data-state={capacityTone}>
          <header>
            <div><Database aria-hidden="true" size={17} /><span><strong>{t("workspace.management.storage.gauges.capacity")}</strong><small>{t("workspace.management.storage.gauges.capacityDetail")}</small></span></div>
            <em>{formatRatioPercent(capacityRatio, locale, t)}</em>
          </header>
          <div
            className="storage-health-capacity-ring"
            role="meter"
            aria-label={t("workspace.management.storage.healthCapacityChartLabel")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={capacityRatio === null ? undefined : capacityPercent}
            aria-valuetext={capacityDisplay}
          >
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                data={capacityData}
                cx="50%"
                cy="50%"
                innerRadius="68%"
                outerRadius="92%"
                startAngle={90}
                endAngle={-270}
              >
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar
                  dataKey="value"
                  background={{ fill: "var(--surface)" }}
                  cornerRadius={6}
                  isAnimationActive={false}
                />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="storage-health-capacity-center">
              <strong>{capacityRatio === null ? t("common.dash") : formatBytes(used ?? 0, locale)}</strong>
              <span>{t("workspace.management.storage.capacityUsedLabel")}</span>
            </div>
          </div>
          <p>{capacityDisplay}</p>
        </article>

        <article className="storage-health-plot storage-health-smart" data-kind="smart" data-state={smartTone}>
          <header>
            <div><CircleCheck aria-hidden="true" size={17} /><span><strong>{t("workspace.management.storage.gauges.smart")}</strong><small>{t("workspace.management.storage.gauges.smartDetail")}</small></span></div>
            <em>{smartRatio === null ? t("common.dash") : formatRatioPercent(smartRatio, locale, t)}</em>
          </header>
          <div className="storage-health-smart-body">
            <div
              className="storage-health-smart-track"
              role="meter"
              aria-label={t("workspace.management.storage.healthSmartChartLabel")}
              aria-valuemin={0}
              aria-valuemax={Math.max(smartTotal, 1)}
              aria-valuenow={smartPassed}
              aria-valuetext={t("workspace.management.storage.healthSmartAria", { passed: smartPassed, failed: smartFailed, unknown: smartUnknown })}
            >
              <span data-state="passed" style={{ width: `${smartTotal ? (smartPassed / smartTotal) * 100 : 0}%` }} />
              <span data-state="failed" style={{ width: `${smartTotal ? (smartFailed / smartTotal) * 100 : 0}%` }} />
              <span data-state="unknown" style={{ width: `${smartTotal ? (smartUnknown / smartTotal) * 100 : 0}%` }} />
            </div>
            <div className="storage-health-smart-value"><strong>{smartDisplay}</strong><span>{t("workspace.management.storage.gauges.smart")}</span></div>
            <ul className="storage-health-legend">
              <li data-state="passed"><i />{t("workspace.management.storage.smart.passed")} <strong>{formatLocaleNumber(smartPassed, locale)}</strong></li>
              <li data-state="failed"><i />{t("workspace.management.storage.smart.failed")} <strong>{formatLocaleNumber(smartFailed, locale)}</strong></li>
              <li data-state="unknown"><i />{t("workspace.management.storage.smart.unknown")} <strong>{formatLocaleNumber(smartUnknown, locale)}</strong></li>
            </ul>
          </div>
        </article>

        <article className="storage-health-plot storage-health-pools" data-kind="pools" data-state={poolTone}>
          <header>
            <div><HardDrive aria-hidden="true" size={17} /><span><strong>{t("workspace.management.storage.gauges.pools")}</strong><small>{t("workspace.management.storage.gauges.poolsDetail")}</small></span></div>
            <em>{poolDisplay}</em>
          </header>
          <div className="storage-health-pools-body">
            <div className="storage-health-pool-value"><strong>{formatLocaleNumber(readyPools, locale)}</strong><span>{t("workspace.management.storage.healthReadyOf", { total: pools.length })}</span></div>
            {pools.length ? (
              <div className="storage-health-pool-track" role="list" aria-label={t("workspace.management.storage.healthPoolsChartLabel")}>
                {pools.map((pool) => {
                  const label = `${pool.name}: ${storagePoolStatusLabel(pool, t)}`;
                  return <span key={pool.id} role="listitem" data-state={storagePoolTone(pool)} aria-label={label} data-tooltip={label} />;
                })}
              </div>
            ) : <div className="storage-health-pool-empty">{t("workspace.management.storage.noPools")}</div>}
          </div>
        </article>
      </div>
    </div>
  );
}
