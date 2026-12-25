/**
 * [INPUT]: 容器、待创建任务、网络和卷。
 * [OUTPUT]: 容器列表、状态提示及网络与卷清单。
 * [POS]: 只通过回调打开检查和创建弹窗。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, EmptyState, SectionHeader } from "@cyberos/ui";
import { ArrowUpRight, CircleAlert, CircleCheck, HardDrive, Info, LoaderCircle, Network, Pause, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DockerContainer, DockerOperation, DockerSummary } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { sortDockerNetworks, sortDockerVolumes } from "../../lib/docker-inventory.js";
import type { Translate } from "./ManagementWidgets.js";
import { dockerEmptyState, containerStateTone, formatContainerMemory, formatPercent } from "./docker-presentation.js";

export function DockerContainerInventory({
  containers, pendingContainerCreates, dockerEnabled, loading, locale, action, onOpen
}: {
  containers: DockerContainer[];
  pendingContainerCreates: DockerOperation[];
  dockerEnabled: boolean;
  loading: boolean;
  locale: SupportedLocale;
  action: ReactNode;
  onOpen: (container: DockerContainer) => void;
}) {
  const { t } = useTranslation();
  return (
    <section className="management-section management-table-section">
      <SectionHeader className="management-section-header"
        title={t("workspace.management.docker.containersTitle")}
        description={t("workspace.management.docker.containersDescription")}
        actions={action}
      />
      {containers.length || pendingContainerCreates.length ? (
        <div className="management-table-wrap">
          <table className="management-table management-table-docker">
            <thead>
              <tr>
                <th>{t("workspace.management.columns.name")}</th>
                <th>{t("workspace.management.columns.status")}</th>
                <th>{t("workspace.management.docker.columns.image")}</th>
                <th>{t("workspace.management.columns.cpu")}</th>
                <th>{t("workspace.management.columns.memory")}</th>
                <th>{t("workspace.management.docker.columns.ports")}</th>
              </tr>
            </thead>
            <tbody>
              {pendingContainerCreates.map((operation) => (
                <tr key={`pending:${operation.id}`} aria-busy="true">
                  <td data-tooltip={operation.targetId}>{operation.targetId}</td>
                  <td>
                    <DockerContainerStatusIndicator
                      state="creating"
                      status={String(t("workspace.management.docker.containerCreating"))}
                      busy
                    />
                  </td>
                  <td>{t("common.dash")}</td>
                  <td>{t("common.dash")}</td>
                  <td>{t("common.dash")}</td>
                  <td>{t("common.dash")}</td>
                </tr>
              ))}
              {containers.map((container) => (
                <tr key={container.id}>
                  <td data-tooltip={container.name}>
                    <UiButton variant="ghost"
                      type="button"
                      className="docker-container-name-trigger"
                      onClick={() => onOpen(container)}
                    >
                      <span>{container.name}</span>
                      <ArrowUpRight aria-hidden="true" size={13} />
                    </UiButton>
                  </td>
                  <td>
                    <DockerContainerStatusIndicator
                      state={container.state}
                      status={container.status || container.state}
                    />
                  </td>
                  <td data-tooltip={container.image}>{container.image}</td>
                  <td>{formatPercent(container.cpuPercent, locale)}</td>
                  <td>{formatContainerMemory(container, locale)}</td>
                  <td data-tooltip={container.ports.join(", ")}>{container.ports.join(", ") || t("common.dash")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState className="management-empty management-table-empty-state">{dockerEmptyState(dockerEnabled, loading, t)}</EmptyState>
      )}
    </section>
  );
}

export function DockerNetworkInventory({
  summary,
  locale,
  t,
  action,
  onOpen
}: {
  summary: DockerSummary | null;
  locale: SupportedLocale;
  t: Translate;
  action: ReactNode;
  onOpen: (network: DockerSummary["networks"][number]) => void;
}) {
  const networks = sortDockerNetworks(summary?.networks ?? []);
  const count = summary?.metrics.networks ?? 0;
  return (
    <section className="management-section docker-inventory-section">
      <SectionHeader className="management-section-header"
        title={String(t("workspace.management.docker.networksTitle"))}
        description={String(t("workspace.management.docker.networksDescription"))}
        actions={action}
      />
      <div className="docker-inventory-list">
        {networks.length ? networks.map((network) => (
          <article className="docker-inventory-row" key={network.id}>
            <Network aria-hidden="true" size={16} />
            <div>
              <UiButton variant="ghost" type="button" className="docker-inventory-name-trigger" data-tooltip={network.name} onClick={() => onOpen(network)}>
                <span>{network.name}</span>
                <ArrowUpRight aria-hidden="true" size={13} />
              </UiButton>
              <span>{network.driver} · {network.scope}</span>
            </div>
            <dl>
              <div><dt>{String(t("workspace.management.docker.inventoryContainers"))}</dt><dd>{formatLocaleNumber(network.containerCount, locale)}</dd></div>
            </dl>
          </article>
        )) : (
          <EmptyState className="management-empty">{String(t(count ? "workspace.management.docker.inventoryUnavailable" : "workspace.management.docker.noNetworks"))}</EmptyState>
        )}
      </div>
    </section>
  );
}

export function DockerStorageInventory({ summary, t, action, onOpen }: {
  summary: DockerSummary | null;
  t: Translate;
  action: ReactNode;
  onOpen: (volume: DockerSummary["volumes"][number]) => void;
}) {
  const volumes = sortDockerVolumes(summary?.volumes ?? []);
  const count = summary?.metrics.volumes ?? 0;
  return (
    <section className="management-section docker-inventory-section">
      <SectionHeader className="management-section-header"
        title={String(t("workspace.management.docker.storageTitle"))}
        description={String(t("workspace.management.docker.storageDescription"))}
        actions={action}
      />
      <div className="docker-inventory-list">
        {volumes.length ? volumes.map((volume) => (
          <article className="docker-inventory-row docker-storage-row" key={volume.name}>
            <HardDrive aria-hidden="true" size={16} />
            <div>
              <UiButton variant="ghost" type="button" className="docker-inventory-name-trigger" data-tooltip={volume.name} onClick={() => onOpen(volume)}>
                <span>{volume.name}</span>
                <ArrowUpRight aria-hidden="true" size={13} />
              </UiButton>
              <span>{volume.driver} · {volume.scope}</span>
            </div>
            <small data-tooltip={volume.mountpoint}>{volume.mountpoint || String(t("common.dash"))}</small>
          </article>
        )) : (
          <EmptyState className="management-empty">{String(t(count ? "workspace.management.docker.inventoryUnavailable" : "workspace.management.docker.noVolumes"))}</EmptyState>
        )}
      </div>
    </section>
  );
}

export function DockerContainerStatusIndicator({
  state,
  status,
  busy = false
}: {
  state: string;
  status: string;
  busy?: boolean;
}) {
  const tone = containerStateTone(state, status);
  const Icon = busy
    ? LoaderCircle
    : state === "running"
      ? CircleCheck
      : state === "paused"
        ? Pause
        : state === "restarting"
          ? RotateCw
          : state === "exited" || state === "dead"
            ? CircleAlert
            : Info;

  return (
    <span
      className="docker-container-status-indicator"
      data-state={tone}
      role="img"
      tabIndex={0}
      aria-label={status}
      aria-busy={busy || undefined}
    >
      <span className="management-row-status-icon" data-state={tone} aria-hidden="true">
        <Icon size={17} strokeWidth={2.2} />
      </span>
      <span className="docker-container-status-tooltip" role="tooltip" aria-hidden="true">
        {status}
      </span>
    </span>
  );
}
