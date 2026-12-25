/**
 * [INPUT]: 语言、无线设置入口和通知回调。
 * [OUTPUT]: 网络面板、接口状态与就绪概览。
 * [POS]: 工作区网络管理面板异步入口。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, EmptyState, SectionHeader, StatusBadge } from "@cyberos/ui";
import { Activity, CircleAlert, CircleCheck, Network, Route } from "lucide-react";
import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { getSystemNetwork, type NetworkSummary, type EthernetStatus, type WifiStatus } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { ManagementDashboardControls, ManagementDashboardGrid, useManagementDashboard } from "./ManagementDashboard.js";
import {
  type Translate,
  type Metric,
  StatusIcon,
  Fact,
  metricWidget,
  ManagementRefreshAction,
  formatNullableNumber
} from "./ManagementWidgets.js";
import {
  NetworkRouteRow,
  NetworkInterfaceDetailsModal,
  networkInterfaceTone,
  networkInterfaceStateLabel,
  formatAddresses,
  formatSpeed
} from "./NetworkInterfaceDetails.js";
import { NetworkTrafficMonitor } from "./NetworkTrafficMonitor.js";
import { PanelHeader, PanelHeaderActions } from "./PanelHeader.js";
import { SystemEthernetManagement } from "./SystemEthernetManagement.js";
import { SystemWifiReadonly } from "./SystemWifiReadonly.js";
import { useSystemSummary } from "./useSystemSummary.js";

export function SystemNetworkManagementPanel({
  locale,
  onOpenWirelessSettings,
  onNotifyError,
  onNotifySuccess
}: {
  locale: SupportedLocale;
  onOpenWirelessSettings: () => void;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const translate = t as Translate;
  const dashboard = useManagementDashboard("network");
  const { summary, setSummary, loading, error, refreshSummary, tone, label, detail, diagnostic } =
    useSystemSummary("network", getSystemNetwork, onNotifyError);
  const [selectedInterfaceId, setSelectedInterfaceId] = useState<string | null>(null);
  const handleEthernetStatus = useCallback((ethernet: EthernetStatus) => {
    setSummary((current) => current
      ? {
          ...current,
          capabilities: {
            ...current.capabilities,
            backend: ethernet.backend === "NetworkManager" ? "NetworkManager" : current.capabilities.backend,
            hostdReady: current.wifi.hostdReady || ethernet.hostdReady,
            canApplyConfiguration:
              (current.wifi.backend === "NetworkManager" && current.wifi.hostdReady)
              || (ethernet.backend === "NetworkManager" && ethernet.hostdReady),
            canManageEthernet:
              ethernet.backend === "NetworkManager" &&
              ethernet.hostdReady &&
              ethernet.devices.length > 0
          },
          ethernet
        }
      : current);
  }, []);
  const handleWifiStatus = useCallback((wifiStatus: WifiStatus) => {
    setSummary((current) => current
      ? {
          ...current,
          capabilities: {
            ...current.capabilities,
            backend: wifiStatus.backend === "NetworkManager" || current.ethernet.backend === "NetworkManager"
              ? "NetworkManager"
              : wifiStatus.backend,
            hostdReady: wifiStatus.hostdReady || current.ethernet.hostdReady,
            canApplyConfiguration:
              (wifiStatus.backend === "NetworkManager" && wifiStatus.hostdReady)
              || (current.ethernet.backend === "NetworkManager" && current.ethernet.hostdReady),
            canManageWifi:
              wifiStatus.backend === "NetworkManager" &&
              wifiStatus.hostdReady &&
              wifiStatus.devices.length > 0,
            canManageHotspot:
              wifiStatus.backend === "NetworkManager" &&
              wifiStatus.hostdReady &&
              wifiStatus.devices.some((device) => device.capabilities.accessPoint)
          },
          wifi: { ...wifiStatus, profiles: current.wifi.profiles }
        }
      : current);
  }, []);

  const interfaces = summary?.interfaces ?? [];
  const routes = summary?.routes ?? [];
  const selectedInterface = interfaces.find((networkInterface) => networkInterface.id === selectedInterfaceId) ?? null;

  return (
    <section className="workspace-management" aria-label={t("workspace.management.network.title")}>
      <PanelHeader
        icon={<Network aria-hidden="true" size={20} />}
        title={t("workspace.management.network.title")}
        subtitle={t("workspace.management.network.description")}
        actions={<PanelHeaderActions label={t("workspace.management.actions.label")}>
          <ManagementDashboardControls dashboard={dashboard} disabled={loading} />
          <ManagementRefreshAction loading={loading} onRefresh={refreshSummary} />
        </PanelHeaderActions>}
      />

      <div className="management-body">
        <ManagementDashboardGrid
          dashboard={dashboard}
          loading={loading}
          items={[
              {
                id: "overview",
                title: String(t("workspace.management.network.title")),
                content: (
                  <section className="management-command-panel">
                    <div className="management-emblem" aria-hidden="true"><Network size={31} /></div>
                    <div className="management-command-copy">
                      <div>
                        <StatusBadge className="management-status-pill" data-state={tone}>{label}</StatusBadge>
                        <h3>{t("workspace.management.network.title")}</h3>
                        <p data-tooltip={diagnostic}>{detail}</p>
                      </div>
                      <dl className="management-fact-list">
                        <Fact label={t("workspace.management.network.facts.backend")} value={summary?.capabilities.backend ?? t("common.dash")} />
                        <Fact label={translate("workspace.management.network.facts.mode")} value={summary?.capabilities.canManageWifi || summary?.capabilities.canManageEthernet ? translate("workspace.management.network.wifi.managedMode") : translate("workspace.management.values.readOnly")} />
                        <Fact label={t("workspace.management.network.facts.defaultRoutes")} value={formatLocaleNumber(summary?.metrics.defaultRoutes ?? 0, locale)} />
                        <Fact label={t("workspace.management.network.facts.interfaces")} value={formatLocaleNumber(summary?.metrics.interfaces ?? 0, locale)} />
                      </dl>
                    </div>
                  </section>
                )
              },
              ...networkMetrics(summary, locale, translate).map(metricWidget),
              {
                id: "ethernet",
                title: String(t("workspace.management.network.ethernet.title")),
                content: summary ? (
                  <SystemEthernetManagement
                    ethernet={summary.ethernet}
                    canManageEthernet={summary.capabilities.canManageEthernet}
                    locale={locale}
                    onStatus={handleEthernetStatus}
                    onRefresh={refreshSummary}
                    onNotifySuccess={(message) => onNotifySuccess(message)}
                    onNotifyError={onNotifyError}
                  />
                ) : (
                  <section className="management-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.network.ethernet.title")} description={t("workspace.management.network.ethernet.description")} />
                    <EmptyState className="management-empty">{error ?? t("workspace.management.network.loadError")}</EmptyState>
                  </section>
                )
              },
              {
                id: "wifi",
                title: String(t("workspace.management.network.wifi.title")),
                content: summary ? (
                  <SystemWifiReadonly
                    wifi={summary.wifi}
                    onStatus={handleWifiStatus}
                    onOpenSettings={onOpenWirelessSettings}
                  />
                ) : (
                  <section className="management-section">
                    <SectionHeader className="management-section-header"
                      title={t("workspace.management.network.wifi.title")}
                      description={t("workspace.management.network.wifi.description")}
                    />
                    <EmptyState className="management-empty">{error ?? t("workspace.management.network.loadError")}</EmptyState>
                  </section>
                )
              },
              {
                id: "traffic",
                title: String(t("workspace.management.network.traffic.title")),
                content: <NetworkTrafficMonitor interfaces={interfaces} locale={locale} t={translate} />
              },
              {
                id: "interfaces",
                title: String(t("workspace.management.network.interfacesTitle")),
                content: (
                  <section className="management-section management-table-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.network.interfacesTitle")} description={t("workspace.management.network.interfacesDescription")} />
                    {interfaces.length ? (
                      <div className="management-table-wrap">
                        <table className="management-table management-table-network">
                          <thead><tr><th>{t("workspace.management.columns.name")}</th><th>{t("workspace.management.columns.status")}</th><th>{t("workspace.management.network.columns.kind")}</th><th>{t("workspace.management.network.columns.addresses")}</th><th>{t("workspace.management.network.columns.mac")}</th><th>{t("workspace.management.network.columns.speed")}</th><th>{t("workspace.management.network.columns.mtu")}</th><th>{t("workspace.management.network.columns.defaultRoute")}</th></tr></thead>
                          <tbody>{interfaces.map((networkInterface) => (
                            <tr key={networkInterface.id}>
                              <td data-tooltip={networkInterface.name}><UiButton variant="ghost" type="button" className="network-interface-name-button" onClick={() => setSelectedInterfaceId(networkInterface.id)} aria-label={t("workspace.management.network.openInterfaceDetails", { name: networkInterface.name })}>{networkInterface.name}</UiButton></td>
                              <td><StatusIcon tone={networkInterfaceTone(networkInterface)} label={networkInterfaceStateLabel(networkInterface, translate)} /></td>
                              <td>{translate(`workspace.management.network.kinds.${networkInterface.kind}`)}</td>
                              <td data-tooltip={formatAddresses(networkInterface)}>{formatAddresses(networkInterface)}</td>
                              <td data-tooltip={networkInterface.mac ?? t("common.dash")}>{networkInterface.mac ?? t("common.dash")}</td>
                              <td>{formatSpeed(networkInterface.speedMbps, locale, translate)}</td>
                              <td>{formatNullableNumber(networkInterface.mtu, locale, translate)}</td>
                              <td>{networkInterface.hasDefaultRoute ? translate("common.yes") : translate("common.no")}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    ) : <EmptyState className="management-empty management-table-empty-state">{t("workspace.management.network.noInterfaces")}</EmptyState>}
                  </section>
                )
              },
              {
                id: "routes",
                title: String(t("workspace.management.network.routesTitle")),
                content: (
                  <section className="management-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.network.routesTitle")} description={t("workspace.management.network.routesDescription")} />
                    <div className="management-workload-list">{routes.length ? routes.map((route, index) => <NetworkRouteRow key={`${route.destination}-${route.device}-${index}`} route={route} />) : <EmptyState className="management-empty">{t("workspace.management.network.noRoutes")}</EmptyState>}</div>
                  </section>
                )
              },
              {
                id: "readiness",
                title: String(t("workspace.management.network.readinessTitle")),
                content: (
                  <section className="management-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.network.readinessTitle")} description={t("workspace.management.network.readinessDescription")} />
                    <NetworkReadinessSummary metrics={summary?.metrics} locale={locale} />
                  </section>
                )
              }
          ]}
        />
      </div>

      {selectedInterface ? (
        <NetworkInterfaceDetailsModal
          networkInterface={selectedInterface}
          routes={routes.filter((route) => route.device === selectedInterface.name)}
          locale={locale}
          t={translate}
          onClose={() => setSelectedInterfaceId(null)}
        />
      ) : null}
    </section>
  );
}

export function NetworkReadinessSummary({
  metrics,
  locale
}: {
  metrics: NetworkSummary["metrics"] | undefined;
  locale: SupportedLocale;
}) {
  const { t } = useTranslation();
  const interfaces = metrics?.interfaces ?? 0;
  const connected = metrics?.connected ?? 0;
  const addresses = metrics?.addresses ?? 0;
  const defaultRoutes = metrics?.defaultRoutes ?? 0;
  const connectedPercent = ratioGauge(connected, interfaces);
  const connectedDisplay = `${formatLocaleNumber(connected, locale)} / ${formatLocaleNumber(interfaces, locale)}`;
  const hasDefaultRoute = defaultRoutes > 0;

  return (
    <dl className="network-readiness-summary" aria-label={t("workspace.management.network.readinessDescription")}>
      <div className="network-readiness-signal" data-kind="ratio" data-state={connected ? "ready" : interfaces ? "warning" : "neutral"}>
        <dt>
          <Activity aria-hidden="true" size={18} />
          <span><strong>{t("workspace.management.network.gauges.connected")}</strong><small>{t("workspace.management.network.gauges.connectedDetail")}</small></span>
        </dt>
        <dd className="network-readiness-ratio">
          <div><strong>{formatLocaleNumber(connected, locale)} <span>/ {formatLocaleNumber(interfaces, locale)}</span></strong><small>{formatLocaleNumber(connectedPercent / 100, locale, { style: "percent", maximumFractionDigits: 0 })}</small></div>
          <div
            className="network-readiness-track"
            role="progressbar"
            aria-label={t("workspace.management.network.gauges.connected")}
            aria-valuemin={0}
            aria-valuemax={Math.max(interfaces, 1)}
            aria-valuenow={connected}
            aria-valuetext={connectedDisplay}
          ><span style={{ width: `${connectedPercent}%` }} /></div>
        </dd>
      </div>

      <div className="network-readiness-signal" data-kind="count" data-state={addresses ? "ready" : interfaces ? "warning" : "neutral"}>
        <dt>
          <Route aria-hidden="true" size={18} />
          <span><strong>{t("workspace.management.network.gauges.addresses")}</strong><small>{t("workspace.management.network.gauges.addressesDetail")}</small></span>
        </dt>
        <dd className="network-readiness-count"><data value={addresses}>{formatLocaleNumber(addresses, locale)}</data></dd>
      </div>

      <div className="network-readiness-signal" data-kind="status" data-state={hasDefaultRoute ? "ready" : "warning"}>
        <dt>
          <Network aria-hidden="true" size={18} />
          <span><strong>{t("workspace.management.network.gauges.defaultRoute")}</strong><small>{t("workspace.management.network.metrics.defaultRoutesDetail")}</small></span>
        </dt>
        <dd className="network-readiness-state">
          {hasDefaultRoute ? <CircleCheck aria-hidden="true" size={20} /> : <CircleAlert aria-hidden="true" size={20} />}
          <span>
            <strong>{t(hasDefaultRoute ? "common.states.ready" : "common.states.missing")}</strong>
            <small>{t(hasDefaultRoute ? "workspace.management.network.gauges.defaultRouteReadyDetail" : "workspace.management.network.gauges.defaultRouteMissingDetail")}</small>
          </span>
        </dd>
      </div>
    </dl>
  );
}

function networkMetrics(
  summary: NetworkSummary | null,
  locale: SupportedLocale,
  t: Translate
): Metric[] {
  const metrics = summary?.metrics;
  return [
    {
      id: "interfaces",
      label: t("workspace.management.network.metrics.interfaces"),
      value: formatLocaleNumber(metrics?.interfaces ?? 0, locale),
      detail: t("workspace.management.network.metrics.interfacesDetail"),
      state: metrics?.interfaces ? "ready" : "neutral",
      Icon: Network
    },
    {
      id: "connected",
      label: t("workspace.management.network.metrics.connected"),
      value: formatLocaleNumber(metrics?.connected ?? 0, locale),
      detail: t("workspace.management.network.metrics.connectedDetail"),
      state: metrics?.connected ? "ready" : "warning",
      Icon: Activity
    },
    {
      id: "addresses",
      label: t("workspace.management.network.metrics.addresses"),
      value: formatLocaleNumber(metrics?.addresses ?? 0, locale),
      detail: t("workspace.management.network.metrics.addressesDetail"),
      state: metrics?.addresses ? "ready" : "neutral",
      Icon: Route
    },
    {
      id: "defaultRoutes",
      label: t("workspace.management.network.metrics.defaultRoutes"),
      value: formatLocaleNumber(metrics?.defaultRoutes ?? 0, locale),
      detail: t("workspace.management.network.metrics.defaultRoutesDetail"),
      state: metrics?.defaultRoutes ? "ready" : "warning",
      Icon: CircleCheck
    }
  ];
}

function ratioGauge(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}
