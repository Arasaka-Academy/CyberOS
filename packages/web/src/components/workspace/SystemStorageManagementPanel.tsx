/**
 * [INPUT]: 语言、队列刷新与通知回调。
 * [OUTPUT]: 存储池、磁盘、健康指标和 iSCSI 面板。
 * [POS]: 工作区存储管理面板异步入口。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, EmptyState, SectionHeader, StatusBadge } from "@cyberos/ui";
import { Activity, CircleCheck, Database, HardDrive, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getSystemStorage, type StorageSummary } from "../../api.js";
import { ISCSI_REFRESH_EVENT } from "../../config/iscsi.js";
import type { StoragePoolFormState } from "../../config/storage-pool.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { IscsiManagementCard } from "./IscsiManagementCard.js";
import { ManagementDashboardControls, ManagementDashboardGrid, useManagementDashboard } from "./ManagementDashboard.js";
import { type Translate, type Metric, StatusIcon, Fact, metricWidget, ManagementRefreshAction } from "./ManagementWidgets.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "./PanelHeader.js";
import { StorageDiskDetailsModal, StorageDiskRow } from "./StorageDiskDetails.js";
import { StorageHealthCharts } from "./StorageHealthCharts.js";
import { StoragePoolCreateDialog } from "./StoragePoolCreateDialog.js";
import { StoragePoolDetailsDialog } from "./StoragePoolDetailsDialog.js";
import {
  type StorageDisk,
  type SystemStoragePool,
  formatNullableBytes,
  storagePoolTone,
  storagePoolStatusLabel,
  formatStorageUsage
} from "./storage-presentation.js";
import { useSystemSummary } from "./useSystemSummary.js";

export function SystemStorageManagementPanel({
  locale,
  onWorkQueuesChanged,
  onNotifyError,
  onNotifySuccess
}: {
  locale: SupportedLocale;
  onWorkQueuesChanged: () => void | Promise<void>;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const translate = t as Translate;
  const dashboard = useManagementDashboard("storage");
  const { summary, loading, setError, refreshSummary, tone, label, detail, diagnostic } =
    useSystemSummary("storage", getSystemStorage, onNotifyError);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedPool, setSelectedPool] = useState<SystemStoragePool | null>(null);
  const [selectedDisk, setSelectedDisk] = useState<StorageDisk | null>(null);
  const [form, setForm] = useState<StoragePoolFormState>({
    name: "",
    raidLevel: "1",
    filesystem: "ext4",
    devices: []
  });
  const canCreatePool = Boolean(summary?.capabilities.canCreatePool);
  const pools = summary?.pools ?? [];
  const disks = summary?.disks ?? [];

  function openCreateModal() {
    setError(null);
    onNotifyError(null);
    onNotifySuccess(null);
    setCreateOpen(true);
  }

  function openPoolDetails(pool: SystemStoragePool) {
    setSelectedPool(pool);
    onNotifyError(null);
    onNotifySuccess(null);
  }

  function openDiskDetails(disk: StorageDisk) {
    setSelectedDisk(disk);
    onNotifyError(null);
    onNotifySuccess(null);
  }

  function closeDiskDetails() {
    setSelectedDisk(null);
  }

  return (
    <section className="workspace-management" aria-label={t("workspace.management.storage.title")}>
      <PanelHeader
        icon={<Database aria-hidden="true" size={20} />}
        title={t("workspace.management.storage.title")}
        subtitle={t("workspace.management.storage.description")}
        actions={<PanelHeaderActions label={t("workspace.management.actions.label")}>
          <ManagementDashboardControls dashboard={dashboard} disabled={loading} />
          <PanelHeaderAction
            label={translate("workspace.management.actions.createPool")}
            type="button"
            onClick={openCreateModal}
            disabled={loading || !canCreatePool}
          >
            <Plus aria-hidden="true" size={17} />
          </PanelHeaderAction>
          <ManagementRefreshAction loading={loading} onRefresh={() => {
            window.dispatchEvent(new Event(ISCSI_REFRESH_EVENT));
            void refreshSummary();
          }} />
        </PanelHeaderActions>}
      />

      <div className="management-body">
        <ManagementDashboardGrid
          dashboard={dashboard}
          loading={loading}
          items={[
              {
                id: "overview",
                title: String(t("workspace.management.storage.title")),
                content: (
                  <section className="management-command-panel">
                    <div className="management-emblem" aria-hidden="true"><Database size={31} /></div>
                    <div className="management-command-copy">
                      <div>
                        <StatusBadge className="management-status-pill" data-state={tone}>{label}</StatusBadge>
                        <h3>{t("workspace.management.storage.title")}</h3>
                        <p data-tooltip={diagnostic}>{detail}</p>
                      </div>
                      <dl className="management-fact-list">
                        <Fact label={t("workspace.management.storage.facts.backend")} value="mdadm" />
                        <Fact
                          label={translate("workspace.management.storage.facts.mode")}
                          value={translate("workspace.management.storage.values.directApply")}
                        />
                        <Fact label={t("workspace.management.storage.facts.pools")} value={formatLocaleNumber(summary?.metrics.pools ?? 0, locale)} />
                        <Fact label={t("workspace.management.storage.facts.arrays")} value={formatLocaleNumber(summary?.metrics.arrays ?? 0, locale)} />
                      </dl>
                    </div>
                  </section>
                )
              },
              ...storageMetrics(summary, locale, translate).map(metricWidget),
              {
                id: "pools",
                title: String(t("workspace.management.storage.poolsTitle")),
                content: (
                  <section className="management-section management-table-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.storage.poolsTitle")} description={t("workspace.management.storage.poolsDescription")} />
                    {pools.length ? (
                      <div className="management-table-wrap">
                        <table className="management-table management-table-storage">
                          <thead><tr><th>{t("workspace.management.columns.name")}</th><th>{t("workspace.management.columns.status")}</th><th>{t("workspace.management.storage.columns.raid")}</th><th>{t("workspace.management.storage.columns.usage")}</th><th>{t("workspace.management.storage.columns.mount")}</th><th>{t("workspace.management.storage.columns.members")}</th></tr></thead>
                          <tbody>{pools.map((pool) => (
                            <tr key={pool.id}>
                              <td data-tooltip={pool.name}><UiButton variant="ghost" type="button" className="storage-pool-name-button" onClick={() => openPoolDetails(pool)} aria-label={t("workspace.management.storage.openPoolDetails", { name: pool.name })}>{pool.name}</UiButton></td>
                              <td><StatusIcon tone={storagePoolTone(pool)} label={storagePoolStatusLabel(pool, translate)} /></td>
                              <td data-tooltip={pool.raidPath}>{pool.raidLevel ?? t("common.dash")}</td>
                              <td>{formatStorageUsage(pool, locale, translate)}</td>
                              <td data-tooltip={pool.mountpoint ?? t("common.dash")}>{pool.mountpoint ?? t("common.dash")}</td>
                              <td data-tooltip={pool.memberDevices.join(", ")}>{pool.memberDevices.length}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    ) : <EmptyState className="management-empty management-table-empty-state">{t("workspace.management.storage.noPools")}</EmptyState>}
                  </section>
                )
              },
              {
                id: "disks",
                title: String(t("workspace.management.storage.disksTitle")),
                content: (
                  <section className="management-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.storage.disksTitle")} description={t("workspace.management.storage.disksDescription")} />
                    <div className="management-workload-list">{disks.length ? disks.map((disk) => <StorageDiskRow key={disk.id} disk={disk} locale={locale} onOpen={() => openDiskDetails(disk)} />) : <EmptyState className="management-empty">{t("workspace.management.storage.noDisks")}</EmptyState>}</div>
                  </section>
                )
              },
              {
                id: "health",
                title: String(t("workspace.management.storage.healthTitle")),
                content: (
                  <section className="management-section">
                    <SectionHeader className="management-section-header" title={t("workspace.management.storage.healthTitle")} description={t("workspace.management.storage.healthDescription")} />
                    <StorageHealthCharts summary={summary} locale={locale} t={translate} />
                  </section>
                )
              },
              {
                id: "iscsi",
                title: "iSCSI",
                loading: false,
                content: <IscsiManagementCard locale={locale} onNotifySuccess={onNotifySuccess} onWorkQueuesChanged={() => { void refreshSummary(); return onWorkQueuesChanged(); }} />
              }
          ]}
        />
      </div>

      {selectedPool ? (
        <StoragePoolDetailsDialog
          key={selectedPool.id}
          selectedPool={selectedPool}
          canDeletePool={Boolean(summary?.capabilities.canDeletePool)}
          locale={locale}
          onNotifyError={onNotifyError}
          onNotifySuccess={onNotifySuccess}
          onWorkQueuesChanged={onWorkQueuesChanged}
          refreshSummary={refreshSummary}
          onClose={() => setSelectedPool(null)}
        />
      ) : null}

      {selectedDisk && summary ? (
        <StorageDiskDetailsModal
          disk={selectedDisk}
          summary={summary}
          locale={locale}
          t={translate}
          onClose={closeDiskDetails}
        />
      ) : null}

      {createOpen ? (
        <StoragePoolCreateDialog
          summary={summary}
          form={form}
          setForm={setForm}
          locale={locale}
          onNotifyError={onNotifyError}
          onNotifySuccess={onNotifySuccess}
          onWorkQueuesChanged={onWorkQueuesChanged}
          onClose={() => setCreateOpen(false)}
          onSubmitStart={() => setError(null)}
        />
      ) : null}
    </section>
  );
}

function storageMetrics(
  summary: StorageSummary | null,
  locale: SupportedLocale,
  t: Translate
): Metric[] {
  const metrics = summary?.metrics;
  return [
    {
      id: "pools",
      label: t("workspace.management.storage.metrics.pools"),
      value: formatLocaleNumber(metrics?.pools ?? 0, locale),
      detail: t("workspace.management.storage.metrics.poolsDetail"),
      state: metrics?.pools ? "ready" : "neutral",
      Icon: Database
    },
    {
      id: "disks",
      label: t("workspace.management.storage.metrics.disks"),
      value: formatLocaleNumber(metrics?.disks ?? 0, locale),
      detail: t("workspace.management.storage.metrics.disksDetail"),
      state: metrics?.disks ? "ready" : "warning",
      Icon: HardDrive
    },
    {
      id: "smart",
      label: t("workspace.management.storage.metrics.smart"),
      value: `${formatLocaleNumber(metrics?.smartPassed ?? 0, locale)} / ${formatLocaleNumber(metrics?.disks ?? 0, locale)}`,
      detail: t("workspace.management.storage.metrics.smartDetail"),
      state: metrics?.smartFailed ? "warning" : metrics?.smartPassed ? "ready" : "neutral",
      Icon: CircleCheck
    },
    {
      id: "capacity",
      label: t("workspace.management.storage.metrics.capacity"),
      value: formatNullableBytes(metrics?.totalBytes ?? null, locale, t),
      detail:
        metrics?.usedBytes === null || metrics?.usedBytes === undefined
          ? t("workspace.management.storage.metrics.capacityDetail")
          : t("workspace.management.storage.metrics.capacityUsed", {
              value: formatBytes(metrics.usedBytes, locale)
            }),
      state: "neutral",
      Icon: Activity
    }
  ];
}
