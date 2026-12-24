/**
 * [INPUT]: 系统状态屏设置与实时状态快照。
 * [OUTPUT]: 提供 OLED 状态屏内容编辑、连接参数和即时预览。
 * [POS]: 系统设置中的状态屏页面；保存由设置外壳统一处理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, Field, Input, Section } from "@cyberos/ui";
import { Check, Cpu, Gauge, HardDrive, MemoryStick, Network, RotateCw, ScreenShare, Server } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { StatusScreenPage, StatusScreenSettings, StatusScreenSnapshot, StatusScreenWidget, StatusScreenWidgetType } from "../../api.js";
import { formatBytes } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { Switch } from "../common/Switch.js";

const WIDGET_TYPES: StatusScreenWidgetType[] = [
  "hostname",
  "network-addresses",
  "network-traffic",
  "disks",
  "storage-pools",
  "cpu",
  "memory",
  "uptime"
];

export function SettingsStatusScreenPage({
  settings,
  snapshot,
  locale,
  loading,
  saving,
  onChange,
  onSubmit
}: {
  settings: StatusScreenSettings | null;
  snapshot: StatusScreenSnapshot | null;
  locale: SupportedLocale;
  loading: boolean;
  saving: boolean;
  onChange: (settings: StatusScreenSettings) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { t } = useTranslation();
  const tr = (key: string) => String(t(key as never));
  const [pageId, setPageId] = useState("");
  useEffect(() => {
    if (!settings?.pages.length) return;
    setPageId((current) => settings.pages.some((page) => page.id === current) ? current : settings.pages[0]!.id);
  }, [settings]);

  const page = settings?.pages.find((item) => item.id === pageId) ?? settings?.pages[0] ?? null;
  const updatePage = (nextPage: StatusScreenPage) => {
    if (!settings) return;
    onChange({ ...settings, pages: settings.pages.map((item) => item.id === nextPage.id ? nextPage : item) });
  };
  const toggleWidget = (widget: StatusScreenWidget) => {
    if (!page) return;
    updatePage(toggleStatusScreenWidget(page, widget.type));
  };

  if (!settings) return null;

  return (
    <form className="settings-form" onSubmit={onSubmit}>
      <div className="settings-content-body status-screen-settings">
        <div className="settings-page-grid">
          <Section className="settings-section-card" title={tr("settings.statusScreen.hardwareTitle")} description={tr("settings.statusScreen.hardwareDescription")} icon={<ScreenShare size={18} aria-hidden="true" />}>
            <div className="settings-switch-row">
              <div><strong>{tr("settings.statusScreen.enabled")}</strong><span>{tr("settings.statusScreen.enabledDescription")}</span></div>
              <Switch checked={settings.enabled} disabled={loading || saving} ariaLabel={tr("settings.statusScreen.enabled")} onCheckedChange={(enabled) => onChange({ ...settings, enabled })} />
            </div>
            <fieldset className="settings-field-grid" disabled={loading || saving}>
              <Field label={tr("settings.statusScreen.bus")}>
                <Input value={settings.bus} onChange={(event) => onChange({ ...settings, bus: event.target.value })} />
              </Field>
              <Field label={tr("settings.statusScreen.address")}>
                <Input inputMode="numeric" value={`0x${settings.address.toString(16)}`} onChange={(event) => onChange({ ...settings, address: parseAddress(event.target.value, settings.address) })} />
              </Field>
              <Field label={tr("settings.statusScreen.brightness")}>
                <Input type="number" min={0} max={255} value={settings.brightness} onChange={(event) => onChange({ ...settings, brightness: clamp(Number(event.target.value), 0, 255) })} />
              </Field>
              <Field label={tr("settings.statusScreen.rotation")}>
                <CustomSelect
                  value={String(settings.rotation)}
                  ariaLabel={tr("settings.statusScreen.rotation")}
                  options={[0, 90, 180, 270].map((rotation) => ({ value: String(rotation), label: `${rotation}°` }))}
                  onChange={(value) => onChange({ ...settings, rotation: Number(value) as StatusScreenSettings["rotation"] })}
                />
              </Field>
              <Field label={tr("settings.statusScreen.refreshInterval")}>
                <Input type="number" min={500} max={60000} step={500} value={settings.refreshIntervalMs} onChange={(event) => onChange({ ...settings, refreshIntervalMs: clamp(Number(event.target.value), 500, 60000) })} />
              </Field>
            </fieldset>
          </Section>

          <Section className="settings-section-card" title={tr("settings.statusScreen.pageTitle")} description={tr("settings.statusScreen.pageDescription")} icon={<Gauge size={18} aria-hidden="true" />}>
            <div className="status-screen-page-tabs" role="tablist" aria-label={tr("settings.statusScreen.page")}>
              {settings.pages.map((item) => <button key={item.id} type="button" role="tab" aria-selected={item.id === page?.id} className={item.id === page?.id ? "is-active" : ""} disabled={loading || saving} onClick={() => setPageId(item.id)}>{item.title}</button>)}
            </div>
            {page ? <div className="status-screen-page-editor">
              <Field label={tr("settings.statusScreen.page")}>
                <Input value={page.title} maxLength={60} disabled={loading || saving} onChange={(event) => updatePage({ ...page, title: event.target.value })} />
              </Field>
              <Field label={tr("settings.statusScreen.pageDuration")}>
                <Input type="number" min={2} max={300} value={page.durationSeconds} disabled={loading || saving} onChange={(event) => updatePage({ ...page, durationSeconds: clamp(Number(event.target.value), 2, 300) })} />
              </Field>
              <fieldset className="status-screen-widget-list" disabled={loading || saving}>
                <legend>{tr("settings.statusScreen.widgets")}</legend>
                {WIDGET_TYPES.map((type) => {
                  const current = page.widgets.find((widget) => widget.type === type) ?? { id: `${page.id}-${type}`, type, enabled: false };
                  return <label key={type} className="status-screen-widget-option"><input type="checkbox" checked={current.enabled} onChange={() => {
                    toggleWidget(current);
                  }} /><span>{widgetLabel(type, t)}</span></label>;
                })}
              </fieldset>
            </div> : null}
          </Section>

          <Section className="settings-section-card status-screen-preview-section" title={tr("settings.statusScreen.previewTitle")} description={tr("settings.statusScreen.previewDescription")} icon={<RotateCw size={18} aria-hidden="true" />}>
            <StatusScreenPreview settings={settings} snapshot={snapshot} locale={locale} page={page} />
          </Section>
        </div>
      </div>
      <DialogActions className="settings-actions">
        <span role="status">{saving ? t("common.actions.saving") : null}</span>
        <div><UiButton variant="primary" className="primary-button" type="submit" disabled={loading || saving}><Check size={15} aria-hidden="true" />{t("common.actions.saveChanges")}</UiButton></div>
      </DialogActions>
    </form>
  );
}

export function toggleStatusScreenWidget(page: StatusScreenPage, type: StatusScreenWidgetType): StatusScreenPage {
  const existing = page.widgets.find((widget) => widget.type === type);
  if (existing) {
    return {
      ...page,
      widgets: page.widgets.map((widget) => widget.id === existing.id ? { ...widget, enabled: !widget.enabled } : widget)
    };
  }
  return {
    ...page,
    widgets: [...page.widgets, { id: `${page.id}-${type}`, type, enabled: true }]
  };
}

function StatusScreenPreview({ settings, snapshot, locale, page }: { settings: StatusScreenSettings; snapshot: StatusScreenSnapshot | null; locale: SupportedLocale; page: StatusScreenPage | null }) {
  const { t } = useTranslation();
  const widgets = useMemo(() => page?.widgets.filter((widget) => widget.enabled) ?? [], [page]);
  if (!snapshot) return <div className="status-screen-preview" aria-busy="true">{String(t("common.states.loading" as never))}</div>;
  return <div className="status-screen-preview" data-rotation={settings.rotation}>
    <header><strong>{snapshot.hostname}</strong><small>{page?.title ?? String(t("settings.statusScreen.previewTitle" as never))}</small></header>
    <div className="status-screen-preview-grid">
      {widgets.map((widget) => <StatusWidget key={widget.id} type={widget.type} snapshot={snapshot} locale={locale} t={t} />)}
    </div>
  </div>;
}

function StatusWidget({ type, snapshot, locale, t }: { type: StatusScreenWidgetType; snapshot: StatusScreenSnapshot; locale: SupportedLocale; t: (key: string) => unknown }) {
  const label = String(widgetLabel(type, t));
  if (type === "hostname") return <article><Cpu size={14} aria-hidden="true" /><strong>{snapshot.hostname}</strong><small>{label}</small></article>;
  if (type === "cpu") return <article><Cpu size={14} aria-hidden="true" /><strong>{percent(snapshot.cpuUsagePercent)}</strong><small>{label}</small></article>;
  if (type === "memory") return <article><MemoryStick size={14} aria-hidden="true" /><strong>{percent(snapshot.memory.usedPercent)}</strong><small>{formatBytes(snapshot.memory.usedBytes, locale)} / {formatBytes(snapshot.memory.totalBytes, locale)}</small></article>;
  if (type === "uptime") return <article><Gauge size={14} aria-hidden="true" /><strong>{formatDuration(snapshot.uptimeSeconds)}</strong><small>{label}</small></article>;
  if (type === "network-addresses") return <article className="status-screen-preview-wide"><Network size={14} aria-hidden="true" /><strong>{label}</strong><div>{snapshot.network.interfaces.filter((item) => item.name !== "lo").slice(0, 2).map((item) => <span key={item.id}><b>{item.name}</b> {item.addresses.filter((address) => address.family === "inet").map((address) => address.address).join(", ") || "—"}</span>)}</div></article>;
  if (type === "network-traffic") return <article className="status-screen-preview-wide"><Network size={14} aria-hidden="true" /><strong>{label}</strong><div>{snapshot.network.interfaces.filter((item) => item.name !== "lo").map((item) => <span key={item.id}><b>{item.name}</b> ↓ {rate(item.rxBytesPerSecond, locale)} ↑ {rate(item.txBytesPerSecond, locale)}</span>)}</div></article>;
  if (type === "disks") return <article className="status-screen-preview-wide"><HardDrive size={14} aria-hidden="true" /><strong>{label}</strong><div className="status-screen-disk-grid">{snapshot.disks.slice(0, 5).map((disk) => <span key={disk.id}><b>{disk.name}</b> {disk.status} · {disk.smart}</span>)}</div></article>;
  return <article className="status-screen-preview-wide"><Server size={14} aria-hidden="true" /><strong>{label}</strong><div>{snapshot.pools.map((pool) => <span key={pool.id}><b>{pool.name}</b> {formatBytes(pool.usedBytes ?? 0, locale)} / {formatBytes(pool.totalBytes ?? 0, locale)} · {percent(pool.usedPercent)}</span>)}</div></article>;
}

function widgetLabel(type: StatusScreenWidgetType, t: (key: string) => unknown): string {
  const key = {
    hostname: "hostname",
    "network-addresses": "networkAddresses",
    "network-traffic": "networkTraffic",
    disks: "disks",
    "storage-pools": "storagePools",
    cpu: "cpu",
    memory: "memory",
    uptime: "uptime"
  }[type];
  return String(t(`settings.statusScreen.${key}`));
}

function parseAddress(value: string, fallback: number): number {
  const parsed = Number.parseInt(value.trim().replace(/^0x/i, ""), 16);
  return Number.isInteger(parsed) ? clamp(parsed, 3, 0x77) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

function percent(value: number | null): string { return value === null ? "—" : `${Math.round(value)}%`; }
function rate(value: number | null, locale: SupportedLocale): string { return value === null ? "—" : `${formatBytes(value, locale)}/s`; }
function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
}
