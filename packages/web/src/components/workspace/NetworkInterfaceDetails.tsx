/**
 * [INPUT]: 网络接口、地址与路由。
 * [OUTPUT]: 接口详情、路由条目和速率格式。
 * [POS]: 系统网络面板的设备明细与状态展示。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogHeader, StatusBadge } from "@cyberos/ui";
import { Network, X, Route } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { NetworkSummary } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { ModalPortal } from "../common/ModalPortal.js";
import {
  type StatusTone,
  type Translate,
  StatusIcon,
  DetailFact,
  workloadStatusIcon,
  formatNullableNumber
} from "./ManagementWidgets.js";

export type NetworkInterface = NetworkSummary["interfaces"][number];
type NetworkRoute = NetworkSummary["routes"][number];

export function NetworkRouteRow({ route }: { route: NetworkRoute }) {
  const { t } = useTranslation();
  const isDefault = route.destination === "default";
  const tone: StatusTone = isDefault ? "ready" : "neutral";
  const target = route.gateway ?? route.preferredSource ?? route.device ?? t("common.dash");

  return (
    <article className="management-workload">
      {workloadStatusIcon(tone)}
      <div>
        <strong>{route.destination}</strong>
        <span data-tooltip={target}>{target}</span>
      </div>
      <em data-state={tone}>{isDefault ? t("workspace.management.network.defaultRoute") : route.family}</em>
      <small>{route.device ?? t("common.dash")}</small>
    </article>
  );
}

export function NetworkInterfaceDetailsModal({
  networkInterface,
  routes,
  locale,
  t,
  onClose
}: {
  networkInterface: NetworkInterface;
  routes: NetworkRoute[];
  locale: SupportedLocale;
  t: Translate;
  onClose: () => void;
}) {
  const stateLabel = networkInterfaceStateLabel(networkInterface, t);
  const kindLabel = t(`workspace.management.network.kinds.${networkInterface.kind}`);
  const facts = [
    { id: "kind", label: t("workspace.management.network.detailFacts.kind"), value: kindLabel },
    { id: "index", label: t("workspace.management.network.detailFacts.index"), value: formatNullableNumber(networkInterface.index, locale, t) },
    { id: "operState", label: t("workspace.management.network.detailFacts.operState"), value: networkInterface.operState ?? t("common.dash") },
    { id: "defaultRoute", label: t("workspace.management.network.detailFacts.defaultRoute"), value: networkInterface.hasDefaultRoute ? t("common.yes") : t("common.no") },
    { id: "mac", label: t("workspace.management.network.detailFacts.mac"), value: networkInterface.mac ?? t("common.dash") },
    { id: "speed", label: t("workspace.management.network.detailFacts.speed"), value: formatSpeed(networkInterface.speedMbps, locale, t) },
    { id: "mtu", label: t("workspace.management.network.detailFacts.mtu"), value: formatNullableNumber(networkInterface.mtu, locale, t) },
    { id: "addresses", label: t("workspace.management.network.detailFacts.addresses"), value: formatLocaleNumber(networkInterface.addresses.length, locale) }
  ];

  useEffect(() => {
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <ModalPortal
      className="management-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
      onRequestClose={onClose}
    >
      <section
        className="management-modal network-interface-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="network-interface-details-title"
      >
        <DialogHeader className="network-interface-details-header" title={networkInterface.name} headingId="network-interface-details-title" actions={<><span className="network-interface-details-icon" aria-hidden="true">
              <Network size={20} />
            </span><span className="eyebrow">{t("workspace.management.network.detailsEyebrow")}</span><StatusBadge className="management-row-status" data-state={networkInterfaceTone(networkInterface)}>
              {stateLabel}
            </StatusBadge><UiButton variant="ghost" iconOnly
            type="button"
            className="management-icon-action"
            onClick={onClose}
            autoFocus
            data-tooltip={t("common.actions.cancel")}
            aria-label={t("common.actions.cancel")}
          >
            <X aria-hidden="true" size={15} />
          </UiButton></>} />

        <div className="network-interface-details-body">
          <section className="network-interface-overview">
            <div className="network-interface-overview-status">
              <StatusIcon tone={networkInterfaceTone(networkInterface)} label={stateLabel} />
            </div>
            <div className="network-interface-overview-copy">
              <span className="eyebrow">{kindLabel}</span>
              <strong>{stateLabel}</strong>
              <p>{t("workspace.management.network.detailsDescription", {
                kind: kindLabel,
                count: formatLocaleNumber(networkInterface.addresses.length, locale)
              })}</p>
            </div>
          </section>

          <div className="network-interface-detail-facts">
            {facts.map((fact) => <DetailFact key={fact.id} label={fact.label} value={fact.value} />)}
          </div>

          <div className="network-interface-detail-columns">
            <section className="network-interface-detail-section" aria-labelledby="network-interface-addresses-title">
              <DialogHeader title={t("workspace.management.network.addressesTitle")} eyebrow={<>IP</>} headingLevel={3} headingId="network-interface-addresses-title" actions={<><strong>{formatLocaleNumber(networkInterface.addresses.length, locale)}</strong></>} />
              {networkInterface.addresses.length ? (
                <div className="network-interface-address-list">
                  {networkInterface.addresses.map((address, index) => (
                    <article key={`${address.family}-${address.address}-${index}`}>
                      <span className="network-interface-family">{address.family}</span>
                      <div>
                        <strong data-tooltip={address.cidr ?? address.address}>{address.cidr ?? address.address}</strong>
                        <span>{[address.scope, address.label].filter(Boolean).join(" · ") || t("common.dash")}</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="network-interface-detail-empty">{t("workspace.management.network.noAddresses")}</p>
              )}
            </section>

            <section className="network-interface-detail-section" aria-labelledby="network-interface-routes-title">
              <DialogHeader title={t("workspace.management.network.interfaceRoutesTitle")} eyebrow={<>{t("workspace.management.network.routesEyebrow")}</>} headingLevel={3} headingId="network-interface-routes-title" actions={<><strong>{formatLocaleNumber(routes.length, locale)}</strong></>} />
              {routes.length ? (
                <div className="network-interface-route-list">
                  {routes.map((route, index) => (
                    <article key={`${route.destination}-${route.gateway}-${index}`}>
                      <Route aria-hidden="true" size={15} />
                      <div>
                        <strong data-tooltip={route.destination}>{route.destination}</strong>
                        <span data-tooltip={route.gateway ?? route.preferredSource ?? t("common.dash")}>
                          {route.gateway ?? route.preferredSource ?? t("common.dash")}
                        </span>
                      </div>
                      <small>{[route.family, route.protocol, route.scope].filter(Boolean).join(" · ")}</small>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="network-interface-detail-empty">{t("workspace.management.network.noInterfaceRoutes")}</p>
              )}
            </section>
          </div>

          <section className="network-interface-flags" aria-labelledby="network-interface-flags-title">
            <DialogHeader title={t("workspace.management.network.flagsTitle")} eyebrow={<>{t("workspace.management.network.linkEyebrow")}</>} headingLevel={3} headingId="network-interface-flags-title" actions={<><strong>{formatLocaleNumber(networkInterface.flags.length, locale)}</strong></>} />
            {networkInterface.flags.length ? (
              <div>{networkInterface.flags.map((flag) => <span key={flag}>{flag}</span>)}</div>
            ) : (
              <p className="network-interface-detail-empty">{t("workspace.management.network.noFlags")}</p>
            )}
          </section>
        </div>
      </section>
    </ModalPortal>
  );
}

export function networkInterfaceTone(networkInterface: NetworkInterface): StatusTone {
  if (networkInterface.state === "connected") {
    return "ready";
  }
  if (networkInterface.state === "up") {
    return "warning";
  }
  if (networkInterface.state === "down") {
    return "offline";
  }
  return "neutral";
}

export function networkInterfaceStateLabel(
  networkInterface: NetworkInterface,
  t: Translate
): string {
  return t(`workspace.management.network.states.${networkInterface.state}`);
}

export function formatAddresses(networkInterface: NetworkInterface): string {
  return networkInterface.addresses.map((address) => address.cidr ?? address.address).join(", ") || "-";
}

export function formatSpeed(speedMbps: number | null, locale: SupportedLocale, t: Translate): string {
  if (speedMbps === null) {
    return t("common.dash");
  }
  if (speedMbps >= 1000) {
    return `${formatLocaleNumber(speedMbps / 1000, locale, { maximumFractionDigits: 1 })} Gbps`;
  }
  return `${formatLocaleNumber(speedMbps, locale)} Mbps`;
}
