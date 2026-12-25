/**
 * [INPUT]: 存储池、虚拟机操作记录和通知回调。
 * [OUTPUT]: 虚拟机概览、实例列表和弹窗。
 * [POS]: 工作区虚拟机面板异步入口。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, EmptyState, Notice, SectionHeader, StatusBadge } from "@cyberos/ui";
import { Activity, ArrowUpRight, Cpu, MonitorCog, Network, Play, RefreshCw, Server } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { VmOperation } from "../../api.js";
import { formatBytes } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { ManagementConsoleDialog } from "./ManagementConsoleDialog.js";
import { ManagementDashboardControls, ManagementDashboardGrid, useManagementDashboard } from "./ManagementDashboard.js";
import { metricWidget } from "./ManagementWidgets.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "./PanelHeader.js";
import type { StorageFilePickerPool } from "./StorageFilePickerDialog.js";
import { VmCreateDialog } from "./VmCreateDialog.js";
import { VmInstanceDetailsDialog, vmStateLabel, vmStateTone, vmDiskCapacity } from "./VmInstanceDetails.js";
import { useVmManagement } from "./useVmManagement.js";

export function VmManagementPanel({
  storagePools,
  selectedStoragePoolId,
  vmOperations,
  locale,
  onWorkQueuesChanged,
  onNotifyError,
  onNotifySuccess
}: {
  storagePools: StorageFilePickerPool[];
  selectedStoragePoolId: string;
  vmOperations: VmOperation[];
  locale: SupportedLocale;
  onWorkQueuesChanged: () => void | Promise<void>;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const dashboard = useManagementDashboard("virtualMachines");
  const {
    summary,
    loading,
    error,
    pendingAction,
    host,
    vmDisabled,
    canMutate,
    canConsole,
    refresh,
    request,
    requestConsole,
    consoleSession,
    closeConsole
  } = useVmManagement({ vmOperations, onWorkQueuesChanged, onNotifyError, onNotifySuccess });
  const [selectedVmId, setSelectedVmId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const statusTone = host?.status === "ready" ? "ready" : host?.status === "degraded" ? "warning" : "offline";
  const selectedVm = selectedVmId ? (summary?.instances.find((vm) => vm.id === selectedVmId) ?? null) : null;
  return (
    <section className="workspace-management" aria-label={t("workspace.management.virtualMachines.title")}>
      <PanelHeader
        icon={<MonitorCog aria-hidden="true" size={20} />}
        title={t("workspace.management.virtualMachines.title")}
        subtitle={t("workspace.management.virtualMachines.description")}
        actions={
          <PanelHeaderActions label={t("workspace.management.actions.label")}>
            <ManagementDashboardControls dashboard={dashboard} disabled={loading} />
            <PanelHeaderAction label={t("common.actions.refresh")} type="button" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw aria-hidden="true" size={17} />
            </PanelHeaderAction>
            <PanelHeaderAction
              label={t("workspace.management.virtualMachines.create")}
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={!canMutate}
            >
              <Play aria-hidden="true" size={17} />
            </PanelHeaderAction>
          </PanelHeaderActions>
        }
      />
      <div className="management-body">
        <ManagementDashboardGrid
          dashboard={dashboard}
          loading={loading}
          items={[
            {
              id: "overview",
              title: String(t("workspace.management.virtualMachines.title")),
              content: (
                <section className="management-command-panel">
                  <div className="management-emblem" aria-hidden="true">
                    <MonitorCog size={31} />
                  </div>
                  <div className="management-command-copy">
                    <div>
                      <StatusBadge className="management-status-pill" data-state={statusTone}>
                        {vmDisabled
                          ? t("workspace.management.virtualMachines.disabled")
                          : host?.kvmAvailable
                            ? "KVM"
                            : t("workspace.management.virtualMachines.kvmMissing")}
                      </StatusBadge>
                      <h3>{host?.libvirtVersion ? `libvirt ${host.libvirtVersion}` : t("workspace.management.virtualMachines.hypervisor")}</h3>
                      <p>
                        {vmDisabled
                          ? t("workspace.management.virtualMachines.disabledDetail")
                          : (host?.error ?? host?.issues?.[0] ?? t("workspace.management.virtualMachines.readyDetail"))}
                      </p>
                    </div>
                    <dl className="management-fact-list">
                      <div>
                        <dt>{t("workspace.management.virtualMachines.facts.storage")}</dt>
                        <dd>{host?.storagePath ?? "-"}</dd>
                      </div>
                      <div>
                        <dt>{t("workspace.management.virtualMachines.facts.network")}</dt>
                        <dd>{host?.networkName ?? "-"}</dd>
                      </div>
                      <div>
                        <dt>{t("workspace.management.virtualMachines.facts.qemu")}</dt>
                        <dd>{host?.qemuVersion ?? "-"}</dd>
                      </div>
                      <div>
                        <dt>{t("workspace.management.virtualMachines.facts.cpu")}</dt>
                        <dd>{host?.cpuCount ?? "-"}</dd>
                      </div>
                    </dl>
                  </div>
                </section>
              )
            },
            metricWidget({
              id: "instances",
              Icon: Server,
              state: "ready",
              label: t("workspace.management.virtualMachines.metrics.instances"),
              value: summary?.metrics.total ?? 0,
              detail: `${summary?.metrics.running ?? 0} running`
            }),
            metricWidget({
              id: "vcpu",
              Icon: Cpu,
              state: "neutral",
              label: t("workspace.management.virtualMachines.metrics.vcpu"),
              value: summary?.metrics.vcpu ?? 0,
              detail: t("workspace.management.virtualMachines.metrics.vcpuDetail")
            }),
            metricWidget({
              id: "memory",
              Icon: Activity,
              state: "neutral",
              label: t("workspace.management.virtualMachines.metrics.memory"),
              value: formatBytes(summary?.metrics.memoryBytes ?? 0, "en"),
              detail: t("workspace.management.virtualMachines.metrics.memoryDetail")
            }),
            metricWidget({
              id: "network",
              Icon: Network,
              state: host?.status === "ready" ? "ready" : "warning",
              label: t("workspace.management.virtualMachines.facts.network"),
              value: summary?.networks.length ?? 0,
              detail: host?.networkName ?? "-"
            }),
            {
              id: "instances",
              title: String(t("workspace.management.virtualMachines.instancesTitle")),
              content: (
                <section className="management-section management-table-section">
                  <SectionHeader
                    className="management-section-header"
                    title={t("workspace.management.virtualMachines.instancesTitle")}
                    description={t("workspace.management.virtualMachines.instancesDescription")}
                  />
                  {error ? (
                    <Notice className="management-empty management-table-empty-state" tone="danger">
                      {error}
                    </Notice>
                  ) : summary?.instances.length ? (
                    <div className="management-table-wrap">
                      <table className="management-table management-table-virtualMachines">
                        <thead>
                          <tr>
                            <th>{t("workspace.management.columns.name")}</th>
                            <th>{t("workspace.management.columns.status")}</th>
                            <th>{t("workspace.management.columns.cpu")}</th>
                            <th>{t("workspace.management.columns.memory")}</th>
                            <th>{t("workspace.management.virtualMachines.columns.disk")}</th>
                            <th>{t("workspace.management.columns.network")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summary.instances.map((vm) => (
                            <tr key={vm.id}>
                              <td data-tooltip={vm.name}>
                                <UiButton
                                  variant="ghost"
                                  type="button"
                                  className="docker-container-name-trigger vm-instance-name-trigger"
                                  onClick={() => setSelectedVmId(vm.id)}
                                  aria-label={String(t("workspace.management.virtualMachines.openDetails", { name: vm.name }))}
                                >
                                  <span>{vm.name}</span>
                                  <ArrowUpRight aria-hidden="true" size={13} />
                                </UiButton>
                              </td>
                              <td>
                                <StatusBadge className="management-row-status" data-state={vmStateTone(vm.state)}>
                                  {vmStateLabel(vm.state, t)}
                                </StatusBadge>
                              </td>
                              <td>{vm.vcpu ?? "-"}</td>
                              <td>{vm.memoryBytes ? formatBytes(vm.memoryBytes, locale) : "-"}</td>
                              <td>{formatBytes(vmDiskCapacity(vm), locale)}</td>
                              <td>{vm.networks.map((network) => network.name || network.source || "-").join(", ") || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState className="management-empty management-table-empty-state">
                      {host?.status === "unavailable"
                        ? t("workspace.management.virtualMachines.unavailableDetail")
                        : t("workspace.management.virtualMachines.noInstances")}
                    </EmptyState>
                  )}
                </section>
              )
            }
          ]}
        />
      </div>
      {selectedVm ? (
        <VmInstanceDetailsDialog
          vm={selectedVm}
          hostArchitecture={host?.architecture ?? null}
          locale={locale}
          canMutate={canMutate}
          canConsole={canConsole}
          pendingAction={pendingAction}
          onClose={() => setSelectedVmId(null)}
          onRequest={request}
          onRequestConsole={requestConsole}
        />
      ) : null}
      {createOpen ? (
        <VmCreateDialog
          summary={summary}
          storagePools={storagePools}
          selectedStoragePoolId={selectedStoragePoolId}
          locale={locale}
          pendingAction={pendingAction}
          request={request}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
      {consoleSession ? (
        <ManagementConsoleDialog kind="vm" title={consoleSession.domainName} websocketUrl={consoleSession.websocketUrl} onClose={closeConsole} />
      ) : null}
    </section>
  );
}
