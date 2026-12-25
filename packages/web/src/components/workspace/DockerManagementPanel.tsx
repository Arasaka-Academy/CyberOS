/**
 * [INPUT]: 存储池、Docker 操作和通知回调。
 * [OUTPUT]: Docker 概览、资源清单与操作弹窗。
 * [POS]: 工作区 Docker 面板异步入口。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { StatusBadge } from "@cyberos/ui";
import { Box, Boxes, Container, Database, Network, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DockerOperation, DockerSummary, DockerDaemonStatus, StoragePool } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { dockerDaemonTone } from "../../lib/docker-daemon.js";
import { toErrorMessage } from "../../lib/format.js";
import { DockerComposeAppDialog } from "./DockerComposeAppDialog.js";
import { type ComposeDialogState, DockerComposeInventory } from "./DockerComposeInventory.js";
import { DockerContainerDetailsDialog, DockerLogsDialog } from "./DockerContainerDetails.js";
import { DockerCreateDialogs } from "./DockerCreateDialogs.js";
import { DockerImageManagement } from "./DockerImageManagement.js";
import { DockerNetworkDetailsDialog, DockerVolumeDetailsDialog } from "./DockerInspectDetails.js";
import { DockerContainerInventory, DockerNetworkInventory, DockerStorageInventory } from "./DockerInventory.js";
import { DockerRuntimePressure } from "./DockerRuntimePressure.js";
import { ManagementConsoleDialog } from "./ManagementConsoleDialog.js";
import { ManagementDashboardControls, ManagementDashboardGrid, useManagementDashboard } from "./ManagementDashboard.js";
import { type Translate, type Metric, metricWidget, ManagementRefreshAction } from "./ManagementWidgets.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "./PanelHeader.js";
import { useDockerManagement, approvedConsoleOperation } from "./useDockerManagement.js";

export function DockerManagementPanel({
  storagePools,
  dockerOperations,
  locale,
  onWorkQueuesChanged,
  onNotifyError,
  onNotifySuccess,
  onNotifyWarning
}: {
  storagePools: StoragePool[];
  dockerOperations: DockerOperation[];
  locale: SupportedLocale;
  onWorkQueuesChanged: () => void | Promise<void>;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
  onNotifyWarning: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const dashboard = useManagementDashboard("docker");
  const {
    summary, daemonStatus, pressureHistory, loading, error, pendingAction, containers, pendingContainerCreates,
    dockerEnabled, canUseDocker, refreshSummary, executeContainerAction, requestComposeAction,
    inspection, requestConsole, consoleSession, closeConsole
  } = useDockerManagement({ dockerOperations, onNotifyError, onNotifySuccess, onWorkQueuesChanged });
  const {
    detailsState, openContainerDetails, closeContainerDetails, logsState, openLogs, closeLogs,
    networkDetailsState, openNetworkDetails, closeNetworkDetails,
    volumeDetailsState, openVolumeDetails, closeVolumeDetails
  } = inspection;
  const [createKind, setCreateKind] = useState<"container" | "volume" | "network" | null>(null);
  const [composeDialog, setComposeDialog] = useState<ComposeDialogState | null>(null);
  const composeProjects = summary?.composeProjects ?? [];

  function renderCreateAction(kind: "container" | "volume" | "network") {
    const label = String(t(`workspace.management.docker.create.titles.${kind}`));
    return (
      <PanelHeaderAction
        label={label}
        type="button"
        onClick={() => setCreateKind(kind)}
        disabled={!canUseDocker || Boolean(pendingAction)}
      >
        <Plus aria-hidden="true" size={17} />
      </PanelHeaderAction>
    );
  }

  return (
    <section className="workspace-management" aria-label={t("workspace.management.docker.title")}>
      <PanelHeader
        icon={<Container aria-hidden="true" size={20} />}
        title={t("workspace.management.docker.title")}
        subtitle={t("workspace.management.docker.description")}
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
                title: String(t("workspace.management.docker.title")),
                content: <section className="management-command-panel">
                  <div className="management-emblem" aria-hidden="true">
                    <Container size={31} />
                  </div>
                  <div className="management-command-copy">
                    <div>
                      <StatusBadge className="management-status-pill" data-state={daemonStatus ? dockerDaemonTone(daemonStatus.state) : "neutral"}>
                        {dockerStatusLabel(daemonStatus, loading, t)}
                      </StatusBadge>
                      <h3>{t("workspace.management.docker.title")}</h3>
                      <p>{dockerStatusDetail(summary, loading, error, t)}</p>
                    </div>
                    <dl className="management-fact-list">
                      <div>
                        <dt>{t("workspace.management.docker.facts.runtime")}</dt>
                        <dd>{summary?.engine.version ?? t("common.dash")}</dd>
                      </div>
                      <div>
                        <dt>{t("workspace.management.docker.facts.storage")}</dt>
                        <dd>{summary?.engine.dockerRootDir ?? t("common.dash")}</dd>
                      </div>
                      <div>
                        <dt>{t("workspace.management.docker.facts.network")}</dt>
                        <dd>{summary?.engine.apiVersion ?? t("common.dash")}</dd>
                      </div>
                      <div>
                        <dt>{t("workspace.management.docker.facts.compose")}</dt>
                        <dd>{formatLocaleNumber(composeProjects.length, locale)}</dd>
                      </div>
                    </dl>
                  </div>
                </section>
              },
              ...dockerMetrics(summary, locale, t).map(metricWidget),
              {
                id: "containers",
                title: String(t("workspace.management.docker.containersTitle")),
                content: <DockerContainerInventory
                  containers={containers}
                  pendingContainerCreates={pendingContainerCreates}
                  dockerEnabled={dockerEnabled}
                  loading={loading}
                  locale={locale}
                  action={renderCreateAction("container")}
                  onOpen={openContainerDetails}
                />
              },
              {
                id: "images",
                title: String(t("workspace.management.docker.images.title")),
                content: <DockerImageManagement
                  images={summary?.images ?? []}
                  engineReady={canUseDocker}
                  engineError={summary?.engine.error ?? error}
                  locale={locale}
                  onRefreshSummary={refreshSummary}
                  onNotifySuccess={(message) => onNotifySuccess(message)}
                  onNotifyError={(message) => onNotifyError(message)}
                />
              },
              {
                id: "pressure",
                title: String(t("workspace.management.docker.pressureTitle")),
                content: <DockerRuntimePressure summary={summary} history={pressureHistory} locale={locale} t={t} />
              },
              {
                id: "networks",
                title: String(t("workspace.management.docker.networksTitle")),
                content: <DockerNetworkInventory summary={summary} locale={locale} t={t} action={renderCreateAction("network")} onOpen={(network) => void openNetworkDetails(network)} />
              },
              {
                id: "storage",
                title: String(t("workspace.management.docker.storageTitle")),
                content: <DockerStorageInventory summary={summary} t={t} action={renderCreateAction("volume")} onOpen={(volume) => void openVolumeDetails(volume)} />
              },
              {
                id: "compose",
                title: String(t("workspace.management.docker.composeTitle")),
                content: <DockerComposeInventory
                  composeProjects={composeProjects}
                  pendingAction={pendingAction}
                  canUseDocker={canUseDocker}
                  dockerEnabled={dockerEnabled}
                  loading={loading}
                  setComposeDialog={setComposeDialog}
                  requestComposeAction={requestComposeAction}
                />
              }
          ]}
        />
      </div>

      {logsState ? <DockerLogsDialog state={logsState} onClose={closeLogs} /> : null}
      {consoleSession ? (
        <ManagementConsoleDialog kind="docker" title={consoleSession.containerId} websocketUrl={consoleSession.websocketUrl} onClose={closeConsole} />
      ) : null}
      {detailsState ? (
        <DockerContainerDetailsDialog
          state={detailsState}
          locale={locale}
          canUseDocker={canUseDocker}
          pendingAction={pendingAction}
          consoleApproved={Boolean(approvedConsoleOperation(detailsState.container, dockerOperations))}
          onClose={closeContainerDetails}
          onAction={(action) => void executeContainerAction(detailsState.container, action)}
          onLogs={() => void openLogs(detailsState.container)}
          onConsole={() => void requestConsole(detailsState.container)}
        />
      ) : null}
      {networkDetailsState ? <DockerNetworkDetailsDialog state={networkDetailsState} locale={locale} onClose={closeNetworkDetails} /> : null}
      {volumeDetailsState ? <DockerVolumeDetailsDialog state={volumeDetailsState} locale={locale} onClose={closeVolumeDetails} /> : null}
      {composeDialog ? (
        <DockerComposeAppDialog
          app={composeDialog.app}
          engineReady={canUseDocker}
          canDeploy={canUseDocker && !pendingAction}
          deleteInitially={composeDialog.deleteInitially}
          onClose={() => setComposeDialog(null)}
          onRefresh={refreshSummary}
          onRequestDeploy={async (app) => Boolean(await requestComposeAction(app, "compose_up"))}
          onNotifySuccess={(message) => onNotifySuccess(message)}
        />
      ) : null}
      {createKind && summary ? <DockerCreateDialogs kind={createKind} summary={summary} storagePools={storagePools} onClose={() => setCreateKind(null)} onError={(message) => onNotifyError(message)} onComplete={async (result) => {
        setCreateKind(null);
        if (result.partialSuccess) {
          onNotifyWarning(result.error ?? t("workspace.management.docker.create.partialStartFailure"));
        } else {
          onNotifySuccess(t("workspace.management.docker.actionCompleted"));
        }
        try {
          await refreshSummary();
        } catch (nextError) {
          // Resource creation already completed; a failed refresh must not turn it into a false create error.
          onNotifyError(toErrorMessage(nextError));
        }
        try {
          await onWorkQueuesChanged();
        } catch (nextError) {
          onNotifyError(toErrorMessage(nextError));
        }
      }} /> : null}
    </section>
  );
}

function dockerMetrics(summary: DockerSummary | null, locale: SupportedLocale, t: Translate): Metric[] {
  const metrics = summary?.metrics;
  return [
    {
      id: "containers",
      label: String(t("workspace.management.docker.metrics.containers")),
      value: metrics ? `${formatLocaleNumber(metrics.containers.running, locale)} / ${formatLocaleNumber(metrics.containers.total, locale)}` : "-",
      detail: String(t("workspace.management.docker.metrics.containersDetail")),
      state: metrics?.containers.running ? ("ready") : ("neutral"),
      Icon: Boxes
    },
    {
      id: "images",
      label: String(t("workspace.management.docker.metrics.images")),
      value: metrics ? formatLocaleNumber(metrics.images, locale) : "-",
      detail: String(t("workspace.management.docker.metrics.imagesDetail")),
      state: "neutral",
      Icon: Box
    },
    {
      id: "networks",
      label: String(t("workspace.management.docker.metrics.networks")),
      value: metrics ? formatLocaleNumber(metrics.networks, locale) : "-",
      detail: String(t("workspace.management.docker.metrics.networksDetail")),
      state: "ready",
      Icon: Network
    },
    {
      id: "volumes",
      label: String(t("workspace.management.docker.metrics.volumes")),
      value: metrics ? formatLocaleNumber(metrics.volumes, locale) : "-",
      detail: String(t("workspace.management.docker.metrics.volumesDetail")),
      state: metrics?.volumes ? ("warning") : ("neutral"),
      Icon: Database
    }
  ];
}

function dockerStatusLabel(
  status: DockerDaemonStatus | null,
  loading: boolean,
  t: Translate
): string {
  if (!status && loading) {
    return String(t("common.states.loading"));
  }
  return String(t(`workspace.management.docker.daemon.states.${status?.state ?? "reconnecting"}`));
}

function dockerStatusDetail(
  summary: DockerSummary | null,
  loading: boolean,
  error: string | null,
  t: Translate
): string {
  if (loading) {
    return String(t("workspace.management.docker.loading"));
  }
  if (error) {
    return String(t("common.states.unavailable"));
  }
  if (!summary?.enabled) {
    return summary?.engine.error
      ? String(t("workspace.management.docker.daemon.engineUnavailable"))
      : String(t("workspace.management.docker.disabledDetail"));
  }
  return summary.engine.error
    ? String(t("workspace.management.docker.daemon.engineUnavailable"))
    : String(t("workspace.management.docker.engineDetail"));
}
