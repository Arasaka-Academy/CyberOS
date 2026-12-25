/**
 * [INPUT]: 容器摘要、检查结果、日志和操作回调。
 * [OUTPUT]: 容器详情和日志弹窗。
 * [POS]: 优先展示最新的运行状态并保留宿主访问覆盖信息。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader, StatusBadge } from "@cyberos/ui";
import {
  CircleAlert,
  Check,
  Container,
  Copy,
  Info,
  LoaderCircle,
  Pause,
  Play,
  RotateCw,
  ScrollText,
  TerminalSquare,
  Trash2,
  X
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DockerContainer, DockerContainerDetails } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { ManagementDetailActionButton } from "./ManagementWidgets.js";
import { containerStateTone, formatPercent } from "./docker-presentation.js";

export function DockerContainerDetailsDialog({
  state,
  locale,
  canUseDocker,
  pendingAction,
  consoleApproved,
  onClose,
  onAction,
  onLogs,
  onConsole
}: {
  state: {
    container: DockerContainer;
    details: DockerContainerDetails | null;
    loading: boolean;
    error: string | null;
  };
  locale: SupportedLocale;
  canUseDocker: boolean;
  pendingAction: string | null;
  consoleApproved: boolean;
  onClose: () => void;
  onAction: (action: "start" | "stop" | "restart" | "remove") => void;
  onLogs: () => void;
  onConsole: () => void;
}) {
  const { t } = useTranslation();
  const translate = t as (key: string) => unknown;
  const [hostAccessCopied, setHostAccessCopied] = useState(false);
  const container = state.details
    ? { ...state.details, ...state.container }
    : state.container;
  const isRunning = container.state === "running";
  const lifecycleAction = isRunning ? "stop" : "start";
  const lifecyclePending = pendingAction === `${lifecycleAction}:${container.id}`;
  const actionBusy = Boolean(pendingAction);
  const statusTone = containerStateTone(container.state, container.status);
  const memory = container.memoryUsageBytes === null
    ? t("common.dash")
    : `${formatBytes(container.memoryUsageBytes, locale)} / ${container.memoryLimitBytes ? formatBytes(container.memoryLimitBytes, locale) : t("common.dash")}`;
  const hostAccessGrants = state.details?.labels["io.cyberos.host-access.grants"]?.split(",").filter(Boolean) ?? [];
  const hostAccessCoverage = containerHostAccessCoverage(hostAccessGrants);
  const hostAccessCoverageReport = hostAccessCoverage.map((item) => (
    `${String(translate(`workspace.management.docker.hostAccess.states.${item.state}`))}: ${String(translate(`workspace.management.docker.hostAccess.coverage.${item.coverage}`))}`
  ));

  function confirmAction(action: "start" | "stop" | "restart" | "remove") {
    if (action === "remove" && !window.confirm(String(t("workspace.management.docker.removeConfirm", { name: container.name })))) {
      return;
    }
    onAction(action);
  }

  return (
    <ModalPortal className="management-modal-backdrop" role="presentation" onRequestClose={onClose}>
      <section className="management-modal docker-container-detail-modal" role="dialog" aria-modal="true" aria-labelledby="docker-container-detail-title">
        <DialogHeader className="docker-container-detail-header" title={container.name} description={<>{container.shortId} <span aria-hidden="true">·</span> {container.image}</>} headingId="docker-container-detail-title" actions={<><div className="docker-container-detail-icon" aria-hidden="true">
              <Container size={18} />
            </div><span className="eyebrow">{t("workspace.management.docker.detailsEyebrow")}</span><div className="docker-container-detail-header-actions">
            <StatusBadge className="management-row-status" data-state={statusTone}>{container.state}</StatusBadge>
            <UiButton variant="ghost" iconOnly type="button" className="management-icon-action" onClick={onClose} aria-label={t("common.actions.dismissNotification")} data-tooltip={t("common.actions.dismissNotification")}>
              <X aria-hidden="true" size={15} />
            </UiButton>
          </div></>} />

        <div className="docker-container-detail-body">
          {state.error ? <p className="docker-container-detail-error"><CircleAlert aria-hidden="true" size={15} />{state.error}</p> : null}
          <section className="docker-container-detail-section docker-container-detail-overview">
            <div className="docker-container-detail-section-heading">
              <div>
                <span className="eyebrow">{t("workspace.management.docker.overviewEyebrow")}</span>
                <h3>{t("workspace.management.docker.overviewTitle")}</h3>
              </div>
              {state.loading ? <LoaderCircle className="is-spinning" aria-label={String(t("common.states.loading"))} size={16} /> : null}
            </div>
            <div className="docker-container-detail-stat-grid">
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.docker.detailStatus")}</span>
                <strong>{container.status || container.state}</strong>
                <small>{container.state}</small>
              </div>
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.docker.detailCpu")}</span>
                <strong>{formatPercent(container.cpuPercent, locale)}</strong>
                <small>{t("workspace.management.docker.detailLiveSample")}</small>
              </div>
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.docker.detailMemory")}</span>
                <strong>{container.memoryPercent === null ? t("common.dash") : `${formatLocaleNumber(container.memoryPercent, locale, { maximumFractionDigits: 1 })}%`}</strong>
                <small>{memory}</small>
              </div>
            </div>
          </section>

          <div className="docker-container-detail-grid">
            <section className="docker-container-detail-section">
              <div className="docker-container-detail-section-heading">
                <div>
                  <span className="eyebrow">{t("workspace.management.docker.configurationEyebrow")}</span>
                  <h3>{t("workspace.management.docker.configurationTitle")}</h3>
                </div>
              </div>
              <dl className="docker-container-detail-list">
                <div><dt>{t("workspace.management.docker.fields.image")}</dt><dd data-tooltip={container.image}>{container.image || t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.created")}</dt><dd>{container.createdAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(container.createdAt)) : t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.command")}</dt><dd data-tooltip={state.details?.command ?? undefined}>{state.details?.command || t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.restartPolicy")}</dt><dd>{state.details?.restartPolicy || t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.workingDir")}</dt><dd>{state.details?.workingDir || t("common.dash")}</dd></div>
              </dl>
            </section>

            <section className="docker-container-detail-section">
              <div className="docker-container-detail-section-heading">
                <div>
                  <span className="eyebrow">{t("workspace.management.docker.networkEyebrow")}</span>
                  <h3>{t("workspace.management.docker.networkTitle")}</h3>
                </div>
              </div>
              <dl className="docker-container-detail-list">
                <div><dt>{t("workspace.management.docker.fields.containerId")}</dt><dd className="is-mono" data-tooltip={container.id}>{container.id}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.compose")}</dt><dd>{container.composeProject ? `${container.composeProject}${container.composeService ? ` / ${container.composeService}` : ""}` : t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.hostname")}</dt><dd>{state.details?.hostname || t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.docker.fields.networks")}</dt><dd>{state.details?.networks?.join(", ") || t("common.dash")}</dd></div>
              </dl>
              <div className="docker-container-detail-ports">
                <span>{t("workspace.management.docker.fields.ports")}</span>
                <div>
                  {container.ports.length ? container.ports.map((port) => <code key={port}>{port}</code>) : <small>{t("common.dash")}</small>}
                </div>
              </div>
            </section>
          </div>

          {hostAccessGrants.length ? (
            <section className="docker-container-detail-section host-access-runtime-detail">
              <div className="docker-container-detail-section-heading">
                <div>
                  <span className="eyebrow">{t("workspace.management.docker.hostAccess.states.runtime")}</span>
                  <h3>{t("workspace.management.docker.hostAccess.title")}</h3>
                </div>
                <UiButton variant="ghost" iconOnly
                  type="button"
                  className="management-icon-action"
                  onClick={() => void navigator.clipboard.writeText(hostAccessCoverageReport.join("\n")).then(() => {
                    setHostAccessCopied(true);
                    window.setTimeout(() => setHostAccessCopied(false), 2_000);
                  })}
                  aria-label={t("workspace.management.docker.hostAccess.copyReport")}
                  data-tooltip={t("workspace.management.docker.hostAccess.copyReport")}
                >
                  {hostAccessCopied ? <Check aria-hidden="true" size={14} /> : <Copy aria-hidden="true" size={14} />}
                </UiButton>
              </div>
              <div className="host-access-coverage">
                {hostAccessCoverage.map((item) => (
                  <span key={item.coverage} data-state={item.state}>
                    {String(translate(`workspace.management.docker.hostAccess.coverage.${item.coverage}`))}
                  </span>
                ))}
              </div>
              <p>{t("workspace.management.docker.hostAccess.recreateToChange")}</p>
            </section>
          ) : null}

          {state.details?.mounts.length ? (
            <section className="docker-container-detail-section">
              <div className="docker-container-detail-section-heading">
                <div>
                  <span className="eyebrow">{t("workspace.management.docker.storageEyebrow")}</span>
                  <h3>{t("workspace.management.docker.mountsTitle")}</h3>
                </div>
              </div>
              <div className="docker-container-detail-mounts">
                {state.details.mounts.map((mount) => (
                  <div key={`${mount.source}-${mount.destination}`}>
                    <strong>{mount.destination}</strong>
                    <span>{mount.source || t("common.dash")}</span>
                    <em>{mount.mode || mount.type || t("common.dash")}</em>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <DialogActions className="docker-container-detail-actions">
          <div className="docker-container-detail-action-note">
            <Info aria-hidden="true" size={14} />
            <span>{t("workspace.management.docker.directActionsNote")}</span>
          </div>
          <div className="docker-container-detail-action-buttons">
            <ManagementDetailActionButton
              label={isRunning ? t("workspace.management.actions.stop") : t("workspace.management.actions.start")}
              Icon={isRunning ? Pause : Play}
              pending={lifecyclePending}
              disabled={!canUseDocker || actionBusy}
              onClick={() => confirmAction(lifecycleAction)}
            />
            <ManagementDetailActionButton
              label={t("workspace.management.actions.restart")}
              Icon={RotateCw}
              pending={pendingAction === `restart:${container.id}`}
              disabled={!canUseDocker || actionBusy}
              onClick={() => confirmAction("restart")}
            />
            <ManagementDetailActionButton label={t("workspace.management.actions.logs")} Icon={ScrollText} disabled={!canUseDocker || actionBusy} onClick={onLogs} />
            <ManagementDetailActionButton
              label={consoleApproved ? t("workspace.management.actions.openConsole") : t("workspace.management.actions.console")}
              Icon={TerminalSquare}
              disabled={!canUseDocker || actionBusy}
              onClick={onConsole}
            />
            <ManagementDetailActionButton
              label={t("workspace.management.actions.remove")}
              Icon={Trash2}
              danger
              pending={pendingAction === `remove:${container.id}`}
              disabled={!canUseDocker || actionBusy}
              onClick={() => confirmAction("remove")}
            />
          </div>
        </DialogActions>
      </section>
    </ModalPortal>
  );
}

export function DockerLogsDialog({
  state,
  onClose
}: {
  state: { container: DockerContainer; content: string; loading: boolean; error: string | null };
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ModalPortal className="management-modal-backdrop" role="presentation" onRequestClose={onClose}>
      <section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="docker-logs-title">
        <DialogHeader title={state.container.name} eyebrow={<>{t("workspace.management.docker.logsEyebrow")}</>} headingId="docker-logs-title" actions={<><UiButton variant="ghost" iconOnly type="button" className="management-icon-action" onClick={onClose} aria-label={t("common.actions.dismissNotification")} data-tooltip={t("common.actions.dismissNotification")}>
            <X aria-hidden="true" size={14} />
          </UiButton></>} />
        <pre className="management-log-output">
          {state.loading
            ? t("common.states.loading")
            : state.error
              ? state.error
              : state.content || t("workspace.management.docker.noLogs")}
        </pre>
      </section>
    </ModalPortal>
  );
}

function containerHostAccessCoverage(
  grants: string[]
): Array<{ coverage: string; state: "runtime" | "unsupported" }> {
  const mapping: Record<string, string[]> = {
    host_os_identity: ["host_identity", "host_time"],
    host_processes: ["host_processes", "host_cpu", "host_memory", "physical_network"],
    host_sys: ["cgroup", "physical_network"],
    nas_capacity: ["nas_capacity"],
    account_map: ["account_map"],
    docker_metadata: ["docker_containers", "docker_networks"],
    systemd_status: ["systemd_units"]
  };
  const configured = grants.flatMap((grant) => mapping[grant.split(":", 1)[0] ?? ""] ?? []);
  return [
    ...[...new Set(configured)].map((coverage) => ({ coverage, state: "runtime" as const })),
    ...["journald", "smart_nvme", "rootfs_capacity", "low_level_kernel"].map((coverage) => ({
      coverage,
      state: "unsupported" as const
    }))
  ];
}
