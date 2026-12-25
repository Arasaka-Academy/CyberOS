/**
 * [INPUT]: 已选存储池、删除能力和刷新回调。
 * [OUTPUT]: 池详情、两步删除和名称确认。
 * [POS]: 隔离池删除流程与成功后摘要刷新。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogHeader, Field, Input, StatusBadge } from "@cyberos/ui";
import { CircleAlert, HardDrive, LoaderCircle, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { deleteStoragePool } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import { toErrorMessage } from "../../lib/format.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { type Translate, DetailFact } from "./ManagementWidgets.js";
import { StoragePoolUsageChart } from "./StorageHealthCharts.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";
import { type SystemStoragePool, storagePoolTone, storagePoolStatusLabel, formatStorageUsage } from "./storage-presentation.js";

export function StoragePoolDetailsDialog({
  selectedPool, canDeletePool, locale, onNotifyError, onNotifySuccess, onWorkQueuesChanged, refreshSummary, onClose
}: Pick<WorkspacePaneProps, "locale" | "onNotifyError" | "onNotifySuccess" | "onWorkQueuesChanged"> & {
  selectedPool: SystemStoragePool;
  canDeletePool: boolean;
  refreshSummary: () => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const translate = t as Translate;
  const [deleteStep, setDeleteStep] = useState<"idle" | "warning" | "confirm">("idle");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const confirmationName = storagePoolConfirmationName(selectedPool);

  function closePoolDetails() {
    if (!deleting) onClose();
  }

  function beginPoolDelete() {
    if (!canDeletePool) {
      return;
    }
    setDeleteStep("warning");
    setDeleteConfirmation("");
  }

  function continuePoolDelete() {
    if (deleteStep === "warning") {
      setDeleteStep("confirm");
    }
  }

  async function submitPoolDelete() {
    if (!canDeletePool || deleteStep !== "confirm" || deleting) {
      return;
    }
    if (deleteConfirmation.trim() !== confirmationName) {
      onNotifyError(t("workspace.management.storage.deleteConfirmationMismatch", { name: confirmationName }));
      return;
    }

    setDeleting(true);
    onNotifyError(null);
    try {
      await deleteStoragePool({
        poolId: selectedPool.id,
        confirmation: confirmationName
      });
      onNotifySuccess(t("workspace.management.storage.poolDeleted"));
      onClose();
      await refreshSummary();
      await onWorkQueuesChanged();
    } catch (nextError) {
      onNotifyError(toErrorMessage(nextError));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ModalPortal
      className="management-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.currentTarget === event.target && closePoolDetails()}
      onRequestClose={closePoolDetails}
    >
      <section
        className="management-modal storage-pool-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-pool-details-title"
      >
        <DialogHeader headingTooltip={selectedPool.name} title={selectedPool.name} eyebrow={<>{t("workspace.management.storage.detailsEyebrow")}</>} headingId="storage-pool-details-title" actions={<><StatusBadge className="management-row-status" data-state={storagePoolTone(selectedPool)}>
              {storagePoolStatusLabel(selectedPool, translate)}
            </StatusBadge><UiButton variant="ghost" iconOnly
            type="button"
            className="management-icon-action"
            onClick={closePoolDetails}
            disabled={deleting}
            data-tooltip={t("common.actions.cancel")}
            aria-label={t("common.actions.cancel")}
          >
            <X aria-hidden="true" size={15} />
          </UiButton></>} />

        <div className="storage-pool-details-body">
          <div className="storage-pool-details-overview">
            <StoragePoolUsageChart pool={selectedPool} locale={locale} t={translate} />
            <div className="storage-pool-details-summary">
              <span className="eyebrow">{t("workspace.management.storage.capacityLabel")}</span>
              <strong>{formatStorageUsage(selectedPool, locale, translate)}</strong>
              <p>{t("workspace.management.storage.detailsDescription")}</p>
            </div>
          </div>

          <div className="storage-pool-details-facts">
            <DetailFact label={translate("workspace.management.storage.detailFacts.raid")} value={selectedPool.raidLevel ?? translate("common.dash")} />
            <DetailFact label={translate("workspace.management.storage.detailFacts.filesystem")} value={selectedPool.filesystem ?? translate("common.dash")} />
            <DetailFact label={translate("workspace.management.storage.detailFacts.mountpoint")} value={selectedPool.mountpoint ?? translate("common.dash")} />
            <DetailFact label={translate("workspace.management.storage.detailFacts.array")} value={selectedPool.raidPath} />
          </div>

          <section className="storage-pool-members" aria-labelledby="storage-pool-members-title">
            <DialogHeader title={t("workspace.management.storage.membersTitle")} eyebrow={<>{t("workspace.management.storage.membersEyebrow")}</>} headingLevel={3} headingId="storage-pool-members-title" actions={<><strong>{formatLocaleNumber(selectedPool.memberDevices.length, locale)}</strong></>} />
            <div className="storage-pool-member-list">
              {selectedPool.memberDevices.map((device) => (
                <div className="storage-pool-member" key={device}>
                  <HardDrive aria-hidden="true" size={15} />
                  <span>{device}</span>
                  <span>{t("workspace.management.storage.memberDevice")}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="storage-pool-delete-panel" data-state={deleteStep === "idle" ? "idle" : "danger"}>
            <div className="storage-pool-delete-copy">
              <CircleAlert aria-hidden="true" size={18} />
              <div>
                <h3>{t("workspace.management.storage.deleteTitle")}</h3>
                <p>
                  {deleteStep === "idle"
                    ? t("workspace.management.storage.deleteDescription")
                    : deleteStep === "warning"
                      ? t("workspace.management.storage.deleteWarning")
                      : t("workspace.management.storage.deleteFinalDescription", { name: confirmationName })}
                </p>
              </div>
            </div>
            {!canDeletePool ? (
              <p className="storage-pool-delete-disabled">{t("workspace.management.storage.deleteUnavailable")}</p>
            ) : deleteStep === "idle" ? (
              <UiButton variant="danger" type="button" className="danger-button" onClick={beginPoolDelete} disabled={deleting}>
                <Trash2 aria-hidden="true" size={15} />
                <span>{t("workspace.management.storage.deletePool")}</span>
              </UiButton>
            ) : deleteStep === "warning" ? (
              <div className="storage-pool-delete-actions">
                <UiButton variant="ghost" type="button" onClick={() => setDeleteStep("idle")} disabled={deleting}>{t("common.actions.cancel")}</UiButton>
                <UiButton variant="danger" type="button" className="danger-button" onClick={continuePoolDelete} disabled={deleting}>
                  <CircleAlert aria-hidden="true" size={15} />
                  <span>{t("workspace.management.storage.deleteContinue")}</span>
                </UiButton>
              </div>
            ) : (
              <div className="storage-pool-delete-confirmation">
                <Field label={t("workspace.management.storage.deleteConfirmationLabel", { name: confirmationName })}>

                  <Input
                    value={deleteConfirmation}
                    onChange={(event) => setDeleteConfirmation(event.target.value)}
                    autoComplete="off"
                    autoFocus
                    disabled={deleting}
                    placeholder={confirmationName}
                  />
                </Field>
                <div className="storage-pool-delete-actions">
                  <UiButton variant="ghost" type="button" onClick={() => setDeleteStep("idle")} disabled={deleting}>{t("common.actions.cancel")}</UiButton>
                  <UiButton variant="danger"
                    type="button"
                    className="danger-button"
                    onClick={() => void submitPoolDelete()}
                    disabled={deleting || deleteConfirmation.trim() !== confirmationName}
                    aria-busy={deleting || undefined}
                  >
                    {deleting ? <LoaderCircle className="storage-pool-spinner" aria-hidden="true" size={15} /> : <Trash2 aria-hidden="true" size={15} />}
                    <span>{deleting ? t("common.states.loading") : t("workspace.management.storage.deleteConfirm")}</span>
                  </UiButton>
                </div>
              </div>
            )}
          </section>
        </div>
      </section>
    </ModalPortal>
  );
}

function storagePoolConfirmationName(pool: SystemStoragePool): string {
  return pool.mountpoint?.split("/").filter(Boolean).at(-1) ?? pool.name;
}
