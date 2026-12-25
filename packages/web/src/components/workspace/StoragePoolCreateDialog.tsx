/**
 * [INPUT]: 存储池草稿、可用磁盘和通知回调。
 * [OUTPUT]: 存储池创建、磁盘可用性和清除确认。
 * [POS]: 保留关闭后的表单草稿，成功创建后清空。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader, EmptyState, Field, Input, Checkbox } from "@cyberos/ui";
import { CircleAlert, LoaderCircle, Plus, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { createStoragePool, type StorageFilesystem, type StorageSummary, type StorageRaidLevel } from "../../api.js";
import {
  isStorageDiskSelectable,
  raidMinimum,
  STORAGE_FILESYSTEMS,
  STORAGE_RAID_LEVELS,
  storageDiskAvailability,
  validateStoragePoolForm,
  type StoragePoolFormState,
  type StoragePoolValidationIssue
} from "../../config/storage-pool.js";
import { formatBytes } from "../../i18n/format.js";
import { toErrorMessage } from "../../lib/format.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { ModalPortal } from "../common/ModalPortal.js";
import type { Translate } from "./ManagementWidgets.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

export function StoragePoolCreateDialog({
  summary, form, setForm, locale, onNotifyError, onNotifySuccess, onWorkQueuesChanged, onClose, onSubmitStart
}: Pick<WorkspacePaneProps, "locale" | "onNotifyError" | "onNotifySuccess" | "onWorkQueuesChanged"> & {
  summary: StorageSummary | null;
  form: StoragePoolFormState;
  setForm: Dispatch<SetStateAction<StoragePoolFormState>>;
  onClose: () => void;
  onSubmitStart: () => void;
}) {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const validationIssues = validateStoragePoolForm(form, summary);
  const availableDisks = summary?.disks ?? [];

  function closeCreateModal() {
    if (!submitting) onClose();
  }

  function toggleDevice(device: string, checked: boolean) {
    setForm((current) => ({
      ...current,
      devices: checked ? [...new Set([...current.devices, device])] : current.devices.filter((path) => path !== device)
    }));
  }

  async function submitStorageProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onNotifyError(null);
    if (!confirmed || submitting) return;
    if (validationIssues.length > 0) {
      onNotifyError(storageValidationIssueText(validationIssues[0]!, t));
      return;
    }

    setSubmitting(true);
    onSubmitStart();
    try {
      await createStoragePool({
        name: form.name.trim(),
        raidLevel: form.raidLevel,
        devices: form.devices,
        filesystem: form.filesystem,
        confirm: true
      });
      onNotifySuccess(t("workspace.management.storage.poolCreated"));
      onClose();
      setForm({ name: "", raidLevel: "1", filesystem: "ext4", devices: [] });
      await onWorkQueuesChanged();
    } catch (nextError) {
      onClose();
      const message = toErrorMessage(nextError);
      onNotifyError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalPortal
      className="management-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.currentTarget === event.target && closeCreateModal()}
      onRequestClose={closeCreateModal}
      closeDisabled={submitting}
    >
      <section
        className="management-modal storage-pool-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-pool-title"
      >
        <DialogHeader title={t("workspace.management.storage.createTitle")} eyebrow={<>{t("workspace.management.storage.createEyebrow")}</>} headingId="storage-pool-title" actions={<><UiButton variant="ghost" iconOnly
            type="button"
            className="management-icon-action"
            onClick={closeCreateModal}
            disabled={submitting}
            data-tooltip={t("common.actions.cancel")}
            aria-label={t("common.actions.cancel")}
          >
            <X aria-hidden="true" size={15} />
          </UiButton></>} />
        <form className="storage-pool-form" onSubmit={submitStorageProposal}>
          <div className="storage-pool-fields">
            <Field label={t("workspace.management.storage.fields.name")}>

              <Input
                value={form.name}
                disabled={submitting}
                onChange={(event) => {
                  setForm((current) => ({ ...current, name: event.target.value }));
                }}
                placeholder="media"
                autoFocus
                autoComplete="off"
                maxLength={32}
              />
            </Field>
            <Field label={t("workspace.management.storage.fields.raid")}>

              <CustomSelect
                value={form.raidLevel}
                disabled={submitting}
                onChange={(selectedValue) => {
                  setForm((current) => ({ ...current, raidLevel: selectedValue as StorageRaidLevel }));
                }}
                ariaLabel={t("workspace.management.storage.fields.raid")}
                options={STORAGE_RAID_LEVELS.map((level) => ({ value: level, label: `RAID ${level} (${t("workspace.management.storage.raidMinimum", { count: raidMinimum(level) })})` }))}
              />
            </Field>
            <Field label={t("workspace.management.storage.fields.filesystem")}>

              <CustomSelect
                value={form.filesystem}
                disabled={submitting}
                onChange={(selectedValue) => {
                  setForm((current) => ({ ...current, filesystem: selectedValue as StorageFilesystem }));
                }}
                ariaLabel={t("workspace.management.storage.fields.filesystem")}
                options={STORAGE_FILESYSTEMS.map((filesystem) => ({ value: filesystem, label: t(`workspace.management.storage.filesystems.${filesystem}`) }))}
              />
            </Field>
          </div>

          <section
            className="storage-disk-selection"
            role="group"
            aria-labelledby="storage-disk-selection-title"
          >
            <h3 id="storage-disk-selection-title">{t("workspace.management.storage.fields.devices")}</h3>
            <p>{t("workspace.management.storage.diskSelectionDescription")}</p>
            <div className="storage-disk-options">
              {availableDisks.length ? (
                availableDisks.map((disk) => {
                  const diskSummary: Pick<StorageSummary, "arrays"> = summary ?? { arrays: [] };
                  const availability = storageDiskAvailability(disk, diskSummary);
                  const selectable = isStorageDiskSelectable(disk, diskSummary);
                  const details = [disk.model, disk.transport, disk.sizeBytes !== null ? formatBytes(disk.sizeBytes, locale) : null]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <label key={disk.id} className="storage-disk-option" data-state={availability}>
                      <Checkbox
                        checked={form.devices.includes(disk.path)}
                        disabled={!selectable || submitting}
                        onChange={(event) => toggleDevice(disk.path, event.target.checked)}
                      />
                      <span>
                        <strong>{disk.path}</strong>
                        <small>{details || t("common.dash")}</small>
                      </span>
                      <em>{storageDiskAvailabilityLabel(availability, t)}</em>
                    </label>
                  );
                })
              ) : (
                <EmptyState className="management-empty">{t("workspace.management.storage.noDisks")}</EmptyState>
              )}
            </div>
          </section>

          <p className="storage-pool-risk-note">
            <CircleAlert aria-hidden="true" size={15} />
            <span>
              {t("workspace.management.storage.eraseWarning", {
                filesystem: t(`workspace.management.storage.filesystems.${form.filesystem}`)
              })}
            </span>
          </p>

          <label className="storage-pool-confirmation">
            <Checkbox
              checked={confirmed}
              disabled={submitting}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>{t("workspace.management.storage.directApplyConfirmation")}</span>
          </label>

          {submitting ? (
            <div className="storage-pool-progress" aria-live="polite">
              <div className="storage-pool-progress-summary">
                <LoaderCircle className="storage-pool-spinner" aria-hidden="true" size={17} />
                <div>
                  <strong id="storage-pool-progress-title">{t("workspace.management.storage.creatingTitle")}</strong>
                  <span id="storage-pool-progress-description">
                    {t("workspace.management.storage.creatingDescription")}
                  </span>
                </div>
              </div>
              <div
                className="storage-pool-progress-track"
                role="progressbar"
                aria-labelledby="storage-pool-progress-title"
                aria-describedby="storage-pool-progress-description"
              >
                <span />
              </div>
            </div>
          ) : null}

          <DialogActions className="storage-pool-form-actions">
            <UiButton variant="secondary" type="button" onClick={closeCreateModal} disabled={submitting} className="secondary-button">
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton variant="primary" type="submit" className="primary-button" disabled={submitting || !confirmed} aria-busy={submitting || undefined}>
              {submitting ? (
                <LoaderCircle className="storage-pool-spinner" aria-hidden="true" size={15} />
              ) : (
                <Plus aria-hidden="true" size={15} />
              )}
              <span>{submitting ? t("common.states.loading") : t("workspace.management.storage.createPool")}</span>
            </UiButton>
          </DialogActions>
        </form>
      </section>
    </ModalPortal>
  );
}

function storageValidationIssueText(issue: StoragePoolValidationIssue, t: Translate): string {
  if (issue.code === "missingName") {
    return t("workspace.management.storage.validation.missingName");
  }
  if (issue.code === "invalidName") {
    return t("workspace.management.storage.validation.invalidName");
  }
  if (issue.code === "noDevices") {
    return t("workspace.management.storage.validation.noDevices");
  }
  if (issue.code === "tooFewDevices") {
    return t("workspace.management.storage.validation.tooFewDevices", { count: issue.minimum ?? 0 });
  }
  if (issue.code === "oddRaid10") {
    return t("workspace.management.storage.validation.oddRaid10");
  }
  if (issue.code === "unavailableDevice") {
    return t("workspace.management.storage.validation.unavailableDevice");
  }
  return t("workspace.management.storage.validation.inventoryIncomplete");
}

function storageDiskAvailabilityLabel(
  availability: ReturnType<typeof storageDiskAvailability>,
  t: Translate
): string {
  return t(`workspace.management.storage.diskStates.${availability}`);
}
