/**
 * [INPUT]: 面板状态、指标、详情和刷新动作。
 * [OUTPUT]: 管理面板共用的指标卡、图标与操作控件。
 * [POS]: 与具体管理 API 和数据请求解耦。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import { CircleAlert, CircleCheck, HardDrive, LoaderCircle, RefreshCw, type LucideIcon, CircleHelp, CircleX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import type { ManagementDashboardItem } from "./ManagementDashboard.js";
import { PanelHeaderAction } from "./PanelHeader.js";

export type StatusTone = "ready" | "warning" | "offline" | "neutral";

export type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface Metric {
  id: string;
  label: string;
  value: string | number;
  detail: string;
  state: StatusTone;
  Icon: LucideIcon;
}

export function StatusIcon({ tone, label }: { tone: StatusTone; label: string }) {
  const Icon = tone === "ready"
    ? CircleCheck
    : tone === "warning"
      ? CircleAlert
      : tone === "offline"
        ? CircleX
        : CircleHelp;

  return (
    <span className="management-row-status-icon" data-state={tone} data-tooltip={label} aria-label={label}>
      <Icon aria-hidden="true" size={17} strokeWidth={2.2} />
    </span>
  );
}

export function DetailFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong data-tooltip={value}>{value}</strong>
    </div>
  );
}

export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd data-tooltip={value}>{value}</dd>
    </div>
  );
}

export function metricWidget(metric: Metric): ManagementDashboardItem {
  return {
    id: `metric-${metric.id}`,
    title: metric.label,
    content: <MetricCard key={metric.id} metric={metric} />
  };
}

function MetricCard({ metric }: { metric: Metric }) {
  const Icon = metric.Icon;
  return (
    <article className="ui-card management-metric" data-state={metric.state}>
      <Icon aria-hidden="true" size={18} />
      <span>{metric.label}</span>
      <strong>{metric.value}</strong>
      <small>{metric.detail}</small>
    </article>
  );
}

export function workloadStatusIcon(state: StatusTone) {
  if (state === "ready") {
    return <CircleCheck aria-hidden="true" size={17} data-state={state} />;
  }
  if (state === "warning") {
    return <CircleAlert aria-hidden="true" size={17} data-state={state} />;
  }
  return <HardDrive aria-hidden="true" size={17} data-state={state} />;
}

export function ManagementDetailActionButton({
  label,
  Icon,
  disabled,
  pending,
  danger,
  onClick
}: {
  label: string;
  Icon: LucideIcon;
  disabled?: boolean;
  pending?: boolean;
  danger?: boolean;
  onClick: () => void;
}) {
  const ButtonIcon = pending ? LoaderCircle : Icon;
  return (
    <UiButton variant={danger ? "danger" : "ghost"} type="button" className={danger ? "docker-detail-action is-danger" : "docker-detail-action"} disabled={disabled} aria-busy={pending || undefined} onClick={onClick} data-tooltip={label}>
      <ButtonIcon className={pending ? "spin" : undefined} aria-hidden="true" size={14} />
      <span>{label}</span>
    </UiButton>
  );
}

export function ManagementRefreshAction({ loading, onRefresh }: { loading: boolean; onRefresh: () => void }) {
  const { t } = useTranslation();
  return (
    <PanelHeaderAction
      label={t("common.actions.refresh")}
      type="button"
      onClick={onRefresh}
      disabled={loading}
      aria-busy={loading || undefined}
    >
      {loading ? <LoaderCircle className="is-spinning" aria-hidden="true" size={16} /> : <RefreshCw aria-hidden="true" size={17} />}
    </PanelHeaderAction>
  );
}

export function formatNullableNumber(value: number | null | undefined, locale: SupportedLocale, t: Translate): string {
  return typeof value !== "number" ? t("common.dash") : formatLocaleNumber(value, locale);
}
