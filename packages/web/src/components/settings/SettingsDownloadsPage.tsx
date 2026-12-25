/**
 * [INPUT]: 下载设置、存储池、语言与目录创建操作。
 * [OUTPUT]: 并发、默认目录、重试、超时和存储限制表单。
 * [POS]: 下载设置页，保存草稿并在目录选择后恢复焦点。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, Field, Notice, Section } from "@cyberos/ui";
import { Check, Download, Folder, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { DownloadSettings } from "../../api.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { HelpLabel, HelpTip } from "../common/HelpTip.js";
import { StorageFilePickerDialog, type StorageFilePickerPool } from "../workspace/StorageFilePickerDialog.js";
import { SettingsNumberField } from "./SettingsNumberField.js";

type DownloadSettingsDraft = Omit<DownloadSettings, "updatedAt">;

export function SettingsDownloadsPage({
  settings,
  loading,
  storagePools,
  locale,
  onRequestCreateFolder,
  onSettingsChange,
  onClose
}: {
  settings: DownloadSettings | null;
  loading: boolean;
  storagePools: StorageFilePickerPool[];
  locale: SupportedLocale;
  onRequestCreateFolder?: (input: { storagePoolId: string; parentPath: string; name: string }) => Promise<void>;
  onSettingsChange: (patch: Partial<DownloadSettingsDraft>) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<DownloadSettingsDraft>(() => downloadSettingsDraft(settings));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const directoryButtonRef = useRef<HTMLButtonElement | null>(null);
  const defaultPool = storagePools.find((pool) => pool.id === draft.defaultStoragePoolId);
  const directoryText = draft.defaultTargetDirectory !== null
    ? `${defaultPool?.name ?? draft.defaultStoragePoolId} / ${draft.defaultTargetDirectory}`
    : t("settings.downloads.directoryNotSet");

  useEffect(() => {
    setDraft(downloadSettingsDraft(settings));
    setSaved(false);
  }, [settings]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading) return;
    setSaving(true);
    setSaved(false);
    setSaveError(null);
    try {
      await onSettingsChange(draft);
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form className="settings-form" onSubmit={(event) => void submit(event)}>
        <div className="settings-content-body">
          <div className="settings-page-grid settings-downloads-grid">
            <Section className="settings-section-card" title={t("settings.downloads.concurrencyTitle")} description={t("settings.downloads.concurrencyDescription")}>
              {([
                { key: "concurrency", id: "download-concurrency", label: "settings.downloads.concurrencyField", help: "settings.downloads.concurrencyHelp" },
                { key: "btConcurrency", id: "download-bt-concurrency", label: "settings.downloads.btConcurrencyField", help: "settings.downloads.btConcurrencyHelp" }
              ] as const).map((control) => (
                <fieldset className="settings-download-control" disabled={loading || saving} key={control.key}>
                  <Field className="settings-preference-field" htmlFor={control.id} label={t(control.label)} help={<HelpTip label={t(control.label)} content={t(control.help)} />}>
                    <CustomSelect
                      id={control.id}
                      value={String(draft[control.key])}
                      ariaLabel={t(control.label)}
                      disabled={loading || saving}
                      options={Array.from({ length: 10 }, (_, index) => index + 1).map((value) => ({
                        value: String(value),
                        label: t("settings.downloads.connectionCount", { count: value })
                      }))}
                      onChange={(value) => setDraft((current) => ({
                        ...current,
                        [control.key]: Number(value)
                      }))}
                    />
                  </Field>
                  <div className="settings-download-visual" aria-hidden="true">
                    <Download size={22} />
                    <strong>{draft[control.key]}</strong>
                    <span>{t("settings.downloads.connectionUnit")}</span>
                  </div>
                </fieldset>
              ))}
              <fieldset className="settings-preference-field settings-download-directory" disabled={loading || saving}>
                <HelpLabel label={t("settings.downloads.defaultDirectory")} content={t("settings.downloads.defaultDirectoryHelp")} htmlFor="download-default-directory" />
                <div className="settings-download-directory-value" data-tooltip={directoryText}>
                  <Folder aria-hidden="true" size={15} />
                  <span>{directoryText}</span>
                </div>
                <div className="settings-download-directory-actions">
                  <UiButton variant="secondary" id="download-default-directory" ref={directoryButtonRef} type="button" className="secondary-button" disabled={!storagePools.some((pool) => pool.status !== "offline")} onClick={() => setPickerOpen(true)}>
                    <Folder aria-hidden="true" size={15} />
                    {t("settings.downloads.chooseDirectory")}
                  </UiButton>
                  <UiButton variant="secondary" type="button" className="secondary-button" disabled={draft.defaultStoragePoolId === null} onClick={() => {
                    setDraft((current) => ({ ...current, defaultStoragePoolId: null, defaultTargetDirectory: null }));
                    setSaved(false);
                    setSaveError(null);
                  }}>{t("settings.downloads.clearDirectory")}</UiButton>
                </div>
              </fieldset>
              <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving}>
                <SettingsNumberField
                  label={t("settings.downloads.parallelRequests")}
                  help={t("settings.downloads.parallelRequestsHelp")}
                  value={draft.parallelRequestsPerTask}
                  min={1}
                  max={8}
                  onChange={(value) => setDraft((current) => ({ ...current, parallelRequestsPerTask: value ?? 1 }))}
                />
                <SettingsNumberField
                  label={t("settings.downloads.segmentedMinBytes")}
                  help={t("settings.downloads.segmentedMinBytesHelp")}
                  value={draft.segmentedDownloadMinBytes}
                  min={1024 * 1024}
                  max={1024 ** 4}
                  step={1024 * 1024}
                  onChange={(value) => setDraft((current) => ({ ...current, segmentedDownloadMinBytes: value ?? 1024 * 1024 }))}
                />
              </fieldset>
            </Section>

            <Section className="settings-section-card" title={t("settings.downloads.retryTitle")} description={t("settings.downloads.retryDescription")}>
              <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving}>
                <SettingsNumberField label={t("settings.downloads.maxAutoRetries")} value={draft.maxAutoRetries} min={0} max={20} onChange={(value) => setDraft((current) => ({ ...current, maxAutoRetries: value ?? 0 }))} />
                <SettingsNumberField label={t("settings.downloads.retryBaseDelayMs")} value={draft.retryBaseDelayMs} min={500} max={60_000} step={500} onChange={(value) => setDraft((current) => ({ ...current, retryBaseDelayMs: value ?? 500 }))} />
                <SettingsNumberField label={t("settings.downloads.retryMaxDelayMs")} value={draft.retryMaxDelayMs} min={draft.retryBaseDelayMs} max={1_800_000} step={1000} onChange={(value) => setDraft((current) => ({ ...current, retryMaxDelayMs: value ?? current.retryBaseDelayMs }))} />
                <SettingsNumberField label={t("settings.downloads.retryAfterMaxDelayMs")} value={draft.retryAfterMaxDelayMs} min={1000} max={3_600_000} step={1000} onChange={(value) => setDraft((current) => ({ ...current, retryAfterMaxDelayMs: value ?? 1000 }))} />
              </fieldset>
            </Section>

            <Section className="settings-section-card" title={t("settings.downloads.timeoutsTitle")} description={t("settings.downloads.timeoutsDescription")}>
              <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving}>
                <SettingsNumberField label={t("settings.downloads.connectTimeoutMs")} value={draft.connectTimeoutMs} min={1000} max={120_000} step={1000} onChange={(value) => setDraft((current) => ({ ...current, connectTimeoutMs: value ?? 1000 }))} />
                <SettingsNumberField label={t("settings.downloads.responseHeaderTimeoutMs")} value={draft.responseHeaderTimeoutMs} min={5000} max={300_000} step={1000} onChange={(value) => setDraft((current) => ({ ...current, responseHeaderTimeoutMs: value ?? 5000 }))} />
                <SettingsNumberField label={t("settings.downloads.readIdleTimeoutMs")} value={draft.readIdleTimeoutMs} min={5000} max={900_000} step={1000} onChange={(value) => setDraft((current) => ({ ...current, readIdleTimeoutMs: value ?? 5000 }))} />
              </fieldset>
            </Section>

            <Section className="settings-section-card" title={t("settings.downloads.storageTitle")} description={t("settings.downloads.storageDescription")}>
              <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving}>
                <SettingsNumberField label={t("settings.downloads.minFreeSpaceBytes")} help={t("settings.downloads.minFreeSpaceHelp")} value={draft.minFreeSpaceBytes} min={0} max={Number.MAX_SAFE_INTEGER} step={1024 * 1024} onChange={(value) => setDraft((current) => ({ ...current, minFreeSpaceBytes: value ?? 0 }))} />
                <SettingsNumberField label={t("settings.downloads.maxFileSizeBytes")} help={t("settings.downloads.maxFileSizeHelp")} value={draft.maxFileSizeBytes} min={1} max={Number.MAX_SAFE_INTEGER} step={1024 * 1024} nullable onChange={(value) => setDraft((current) => ({ ...current, maxFileSizeBytes: value }))} />
              </fieldset>
            </Section>
          </div>
        </div>

        {saveError ? <Notice className="settings-inline-alert" role="alert" tone="danger">{saveError}</Notice> : null}
        <footer className="settings-actions">
          <span role="status">
            {saving
              ? t("settings.downloads.saving")
              : saved
                ? t("settings.downloads.saved")
                : !loading && !settings
                  ? t("settings.downloads.notLoaded")
                  : null}
          </span>
          <div>
            <UiButton variant="secondary" className="secondary-button" type="button" onClick={onClose} disabled={saving}>
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton variant="primary" className="primary-button" type="submit" disabled={loading || saving || !settings} aria-busy={loading || saving || undefined}>
              {saving ? <LoaderCircle aria-hidden="true" size={14} className="is-spinning" /> : <Check aria-hidden="true" size={14} />}
              {t("common.actions.saveChanges")}
            </UiButton>
          </div>
        </footer>
      </form>
      {pickerOpen ? (
        <StorageFilePickerDialog
          pools={storagePools}
          initialPoolId={draft.defaultStoragePoolId ?? storagePools[0]?.id ?? ""}
          {...(draft.defaultTargetDirectory !== null ? { initialPath: draft.defaultTargetDirectory } : {})}
          locale={locale}
          mode="directory"
          returnFocusRef={directoryButtonRef}
          onCancel={() => setPickerOpen(false)}
          onSelect={(selection) => {
            setDraft((current) => ({ ...current, defaultStoragePoolId: selection.storagePoolId, defaultTargetDirectory: selection.path }));
            setPickerOpen(false);
            setSaved(false);
            setSaveError(null);
          }}
          {...(onRequestCreateFolder ? { onRequestCreateFolder } : {})}
        />
      ) : null}
    </>
  );
}

function downloadSettingsDraft(settings: DownloadSettings | null): DownloadSettingsDraft {
  if (settings) {
    const { updatedAt: _updatedAt, ...draft } = settings;
    return draft;
  }
  return {
    concurrency: 1,
    btConcurrency: 3,
    defaultStoragePoolId: null,
    defaultTargetDirectory: null,
    parallelRequestsPerTask: 4,
    segmentedDownloadMinBytes: 64 * 1024 * 1024,
    maxAutoRetries: 5,
    retryBaseDelayMs: 2_000,
    retryMaxDelayMs: 300_000,
    retryAfterMaxDelayMs: 900_000,
    connectTimeoutMs: 15_000,
    responseHeaderTimeoutMs: 30_000,
    readIdleTimeoutMs: 60_000,
    minFreeSpaceBytes: 0,
    maxFileSizeBytes: null
  };
}
