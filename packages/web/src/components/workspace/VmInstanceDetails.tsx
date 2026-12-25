/**
 * [INPUT]: 虚拟机实例、宿主架构和可用操作。
 * [OUTPUT]: 详情弹窗、生命周期按钮和状态格式。
 * [POS]: 实例详情与列表共享资源和状态计算。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader, EmptyState, StatusBadge } from "@cyberos/ui";
import {
  Database,
  Info,
  MonitorCog,
  Pause,
  Play,
  Power,
  RefreshCcw,
  RotateCw,
  Square,
  TerminalSquare,
  Trash2,
  X
} from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { VmSummary } from "../../api.js";
import { formatBytes } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { vmSnapshotName } from "../../lib/vm-create-form.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { type StatusTone, type Translate, ManagementDetailActionButton } from "./ManagementWidgets.js";
import type { useVmManagement } from "./useVmManagement.js";

interface VmInstanceActionProps {
  vm: VmSummary["instances"][number];
  canMutate: boolean;
  canConsole: boolean;
  pendingAction: string | null;
  onRequest: ReturnType<typeof useVmManagement>["request"];
  onRequestConsole: (vm: VmSummary["instances"][number]) => void | Promise<unknown>;
}

export function VmInstanceDetailsDialog({
  vm,
  hostArchitecture,
  locale,
  canMutate,
  canConsole,
  pendingAction,
  onClose,
  onRequest,
  onRequestConsole
}: VmInstanceActionProps & {
  hostArchitecture: string | null;
  locale: SupportedLocale;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const diskCapacity = vmDiskCapacity(vm);
  const memoryLimit = vm.maxMemoryBytes ?? vm.memoryBytes;

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      const target = previousFocus.current;
      if (target?.isConnected) window.requestAnimationFrame(() => target.focus());
    };
  }, []);

  return (
    <ModalPortal
      className="management-modal-backdrop"
      role="presentation"
      onRequestClose={onClose}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="management-modal docker-container-detail-modal vm-instance-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vm-instance-detail-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
        }}
      >
        <DialogHeader className="docker-container-detail-header" title={vm.name} description={vm.uuid ?? vm.id} headingId="vm-instance-detail-title" actions={<><div className="docker-container-detail-icon" aria-hidden="true">
              <MonitorCog size={18} />
            </div><span className="eyebrow">{t("workspace.management.virtualMachines.detailsEyebrow")}</span><div className="docker-container-detail-header-actions">
            <StatusBadge className="management-row-status" data-state={vmStateTone(vm.state)}>{vmStateLabel(vm.state, t)}</StatusBadge>
            <UiButton variant="ghost" iconOnly type="button" className="management-icon-action" onClick={onClose} data-tooltip={String(t("common.actions.close"))} aria-label={String(t("common.actions.close"))}>
              <X aria-hidden="true" size={15} />
            </UiButton>
          </div></>} />

        <div className="docker-container-detail-body">
          <section className="docker-container-detail-section docker-container-detail-overview">
            <div className="docker-container-detail-section-heading">
              <div>
                <span className="eyebrow">{t("workspace.management.virtualMachines.overviewEyebrow")}</span>
                <h3>{t("workspace.management.virtualMachines.overviewTitle")}</h3>
              </div>
            </div>
            <div className="docker-container-detail-stat-grid vm-instance-detail-stat-grid">
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.virtualMachines.detailStatus")}</span>
                <strong>{vmStateLabel(vm.state, t)}</strong>
                <small>{vm.state}</small>
              </div>
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.virtualMachines.detailVcpu")}</span>
                <strong>{vm.vcpu ?? t("common.dash")}</strong>
                <small>{t("workspace.management.virtualMachines.metrics.vcpuDetail")}</small>
              </div>
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.virtualMachines.detailMemory")}</span>
                <strong>{vm.memoryBytes ? formatBytes(vm.memoryBytes, locale) : t("common.dash")}</strong>
                <small>{memoryLimit ? t("workspace.management.virtualMachines.memoryLimit", { value: formatBytes(memoryLimit, locale) }) : t("common.dash")}</small>
              </div>
              <div className="docker-container-detail-stat">
                <span>{t("workspace.management.virtualMachines.detailDisk")}</span>
                <strong>{formatBytes(diskCapacity, locale)}</strong>
                <small>{t("workspace.management.virtualMachines.diskCount", { count: vm.disks.length })}</small>
              </div>
            </div>
          </section>

          <div className="docker-container-detail-grid">
            <section className="docker-container-detail-section">
              <div className="docker-container-detail-section-heading">
                <div>
                  <span className="eyebrow">{t("workspace.management.virtualMachines.identityEyebrow")}</span>
                  <h3>{t("workspace.management.virtualMachines.identityTitle")}</h3>
                </div>
              </div>
              <dl className="docker-container-detail-list">
                <div><dt>{t("workspace.management.virtualMachines.fields.name")}</dt><dd>{vm.name}</dd></div>
                <div><dt>{t("workspace.management.virtualMachines.fields.uuid")}</dt><dd className="is-mono" data-tooltip={vm.uuid ?? vm.id}>{vm.uuid ?? vm.id}</dd></div>
                <div><dt>{t("workspace.management.virtualMachines.fields.os")}</dt><dd>{vm.os || t("common.dash")}</dd></div>
                <div><dt>{t("workspace.management.virtualMachines.fields.architecture")}</dt><dd>{hostArchitecture || t("common.dash")}</dd></div>
              </dl>
            </section>

            <section className="docker-container-detail-section">
              <div className="docker-container-detail-section-heading">
                <div>
                  <span className="eyebrow">{t("workspace.management.virtualMachines.networkEyebrow")}</span>
                  <h3>{t("workspace.management.virtualMachines.interfacesTitle")}</h3>
                </div>
              </div>
              {vm.networks.length ? (
                <div className="docker-container-detail-mounts vm-instance-detail-resources">
                  {vm.networks.map((network, index) => (
                    <div key={`${network.name}-${network.mac ?? index}`}>
                      <strong>{network.name || t("workspace.management.virtualMachines.interfaceLabel", { index: index + 1 })}</strong>
                      <span data-tooltip={network.source ?? undefined}>{network.source || t("common.dash")}</span>
                      <em>{network.mac || t("common.dash")}</em>
                    </div>
                  ))}
                </div>
              ) : <EmptyState className="management-empty">{t("workspace.management.virtualMachines.noInterfaces")}</EmptyState>}
            </section>
          </div>

          <section className="docker-container-detail-section">
            <div className="docker-container-detail-section-heading">
              <div>
                <span className="eyebrow">{t("workspace.management.virtualMachines.storageEyebrow")}</span>
                <h3>{t("workspace.management.virtualMachines.disksTitle")}</h3>
              </div>
            </div>
            {vm.disks.length ? (
              <div className="docker-container-detail-mounts vm-instance-detail-resources">
                {vm.disks.map((disk, index) => (
                  <div key={`${disk.source}-${index}`}>
                    <strong>{t("workspace.management.virtualMachines.diskLabel", { index: index + 1 })}</strong>
                    <span data-tooltip={disk.source}>{disk.source}</span>
                    <em>{disk.capacityBytes === null ? t("common.dash") : formatBytes(disk.capacityBytes, locale)}</em>
                  </div>
                ))}
              </div>
            ) : <EmptyState className="management-empty">{t("workspace.management.virtualMachines.noDisks")}</EmptyState>}
          </section>
        </div>

        <DialogActions className="docker-container-detail-actions">
          <div className="docker-container-detail-action-note">
            <Info aria-hidden="true" size={14} />
            <span>{t("workspace.management.virtualMachines.actionsNote")}</span>
          </div>
          <VmInstanceActions
            vm={vm}
            canMutate={canMutate}
            canConsole={canConsole}
            pendingAction={pendingAction}
            onRequest={onRequest}
            onRequestConsole={onRequestConsole}
          />
        </DialogActions>
      </section>
    </ModalPortal>
  );
}

export function VmInstanceActions({
  vm,
  canMutate,
  canConsole,
  pendingAction,
  onRequest,
  onRequestConsole
}: VmInstanceActionProps) {
  const { t } = useTranslation();
  const actionDisabled = !canMutate || pendingAction !== null;
  const consoleDisabled = !canConsole || pendingAction !== null;
  const domainName = vm.name;

  function remove() {
    if (window.confirm(String(t("workspace.management.virtualMachines.removeConfirm", { name: domainName })))) {
      void onRequest("delete", domainName);
    }
  }

  return (
    <div className="docker-container-detail-action-buttons vm-instance-detail-action-buttons">
      {vm.state === "running" ? (
        <>
          <ManagementDetailActionButton label={t("workspace.management.actions.stop")} disabled={actionDisabled} pending={pendingAction === `shutdown:${domainName}`} Icon={Power} onClick={() => onRequest("shutdown", domainName)} />
          <ManagementDetailActionButton label={t("workspace.management.actions.pause")} disabled={actionDisabled} pending={pendingAction === `pause:${domainName}`} Icon={Pause} onClick={() => onRequest("pause", domainName)} />
          <ManagementDetailActionButton label={t("workspace.management.actions.forceStop")} disabled={actionDisabled} pending={pendingAction === `stop:${domainName}`} Icon={Square} danger onClick={() => onRequest("stop", domainName)} />
          <ManagementDetailActionButton label={t("workspace.management.actions.restart")} disabled={actionDisabled} pending={pendingAction === `restart:${domainName}`} Icon={RotateCw} onClick={() => onRequest("restart", domainName)} />
          <ManagementDetailActionButton label={t("workspace.management.actions.reset")} disabled={actionDisabled} pending={pendingAction === `reset:${domainName}`} Icon={RefreshCcw} danger onClick={() => onRequest("reset", domainName)} />
        </>
      ) : vm.state === "paused" ? (
        <>
          <ManagementDetailActionButton label={t("workspace.management.actions.resume")} disabled={actionDisabled} pending={pendingAction === `resume:${domainName}`} Icon={Play} onClick={() => onRequest("resume", domainName)} />
          <ManagementDetailActionButton label={t("workspace.management.actions.forceStop")} disabled={actionDisabled} pending={pendingAction === `stop:${domainName}`} Icon={Square} danger onClick={() => onRequest("stop", domainName)} />
          <ManagementDetailActionButton label={t("workspace.management.actions.reset")} disabled={actionDisabled} pending={pendingAction === `reset:${domainName}`} Icon={RefreshCcw} danger onClick={() => onRequest("reset", domainName)} />
        </>
      ) : (
        <ManagementDetailActionButton label={t("workspace.management.actions.start")} disabled={actionDisabled} pending={pendingAction === `start:${domainName}`} Icon={Play} onClick={() => onRequest("start", domainName)} />
      )}
      {vm.state === "running" || vm.state === "paused" ? <ManagementDetailActionButton label={t("workspace.management.actions.snapshot")} disabled={actionDisabled} pending={pendingAction === `snapshot:${domainName}`} Icon={Database} onClick={() => onRequest("snapshot", domainName, { snapshotName: vmSnapshotName(domainName) })} /> : null}
      {vm.state === "running" || vm.state === "paused" ? <ManagementDetailActionButton label={t("workspace.management.actions.console")} disabled={consoleDisabled} pending={pendingAction === `console:${domainName}`} Icon={TerminalSquare} onClick={() => onRequestConsole(vm)} /> : null}
      <ManagementDetailActionButton label={t("workspace.management.actions.remove")} disabled={actionDisabled} pending={pendingAction === `delete:${domainName}`} Icon={Trash2} danger onClick={remove} />
    </div>
  );
}

export function vmStateLabel(state: VmSummary["instances"][number]["state"], t: Translate): string {
  if (state === "running") return String(t("workspace.management.states.running"));
  if (state === "paused") return String(t("workspace.management.states.paused"));
  if (state === "shutoff") return String(t("workspace.management.states.stopped"));
  if (state === "crashed") return String(t("workspace.management.states.attention"));
  return String(t("workspace.management.states.offline"));
}

export function vmStateTone(state: VmSummary["instances"][number]["state"]): StatusTone {
  if (state === "running") return "ready";
  if (state === "paused") return "warning";
  if (state === "shutoff" || state === "crashed") return "offline";
  return "neutral";
}

export function vmDiskCapacity(vm: VmSummary["instances"][number]): number {
  return vm.disks.reduce((sum, disk) => sum + (disk.capacityBytes ?? 0), 0);
}
