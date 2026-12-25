/**
 * [INPUT]: 照片库、处理设置、状态、存储池与各资源就绪标记。
 * [OUTPUT]: 照片目录选择、地图代理、语义搜索及处理参数设置。
 * [POS]: 照片设置页，保留配置和状态的独立加载与提交。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { systemProxyUrl, type SystemProxySettingsRecord } from "@cyberos/shared";
import { Button as UiButton, Notice, Section } from "@cyberos/ui";
import { AlertTriangle, Check, Folder, LoaderCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { getSystemProxySettings, type PhotoLibrarySettings, type PhotoLibraryStatus, type PhotoProcessingSettings } from "../../api.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { HelpTip } from "../common/HelpTip.js";
import { Switch } from "../common/Switch.js";
import { PanelContentSkeleton } from "../workspace/ManagementSkeleton.js";
import { StorageFilePickerDialog, type StorageFilePickerPool, type StorageFileSelection } from "../workspace/StorageFilePickerDialog.js";
import { PhotosSemanticSettingsCard } from "./PhotosSemanticSettingsCard.js";
import { SettingsNumberField } from "./SettingsNumberField.js";

export function SettingsPhotosPage({
  settings,
  status,
  processingSettings,
  storagePools,
  locale,
  loading,
  libraryReady = true,
  processingReady = true,
  libraryLoading = false,
  processingLoading = false,
  statusLoading = false,
  onLibrarySettingsChange,
  onSettingsChange,
  onOpenProxy,
  onRequestCreateFolder,
  onClose
}: {
  settings: PhotoLibrarySettings | null;
  status: PhotoLibraryStatus | null;
  processingSettings: PhotoProcessingSettings | null;
  storagePools: StorageFilePickerPool[];
  locale: SupportedLocale;
  loading: boolean;
  libraryReady?: boolean;
  processingReady?: boolean;
  libraryLoading?: boolean;
  processingLoading?: boolean;
  statusLoading?: boolean;
  onLibrarySettingsChange: (input: PhotoLibraryDraft) => Promise<PhotoLibrarySettings>;
  onSettingsChange: (patch: Partial<PhotoSettingsDraft>) => Promise<void>;
  onOpenProxy: () => void;
  onRequestCreateFolder?: (input: {
    storagePoolId: string;
    parentPath: string;
    name: string;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<PhotoSettingsDraft>(() => photoSettingsDraft(processingSettings));
  const [libraryDraft, setLibraryDraft] = useState<PhotoLibraryDraft | null>(() => photoLibraryDraft(settings));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [proxy, setProxy] = useState<SystemProxySettingsRecord | null>(null);
  const [proxyLoading, setProxyLoading] = useState(true);
  const [proxyUnavailable, setProxyUnavailable] = useState(false);

  useEffect(() => {
    let disposed = false;
    void getSystemProxySettings().then((settings) => {
      if (!disposed) setProxy(settings);
    }).catch(() => {
      if (!disposed) setProxyUnavailable(true);
    }).finally(() => {
      if (!disposed) setProxyLoading(false);
    });
    return () => { disposed = true; };
  }, []);

  useEffect(() => {
    setDraft(photoSettingsDraft(processingSettings));
  }, [processingSettings]);

  useEffect(() => {
    setLibraryDraft(photoLibraryDraft(settings));
    setSaved(false);
  }, [settings]);

  const stateLabel = String(loading && !status
    ? t("common.states.loading")
    : status
      ? t(`settings.photos.states.${status.state}`)
      : t("common.states.unavailable"));
  const hasStatusProblem = !settings || Boolean(status?.error) ||
    status?.state === "degraded" || status?.state === "offline" || status?.state === "unconfigured";
  const selectedPool = storagePools.find((pool) => pool.id === libraryDraft?.storagePoolId) ?? null;
  const proxyConfigured = Boolean(proxy?.host && proxy.port !== null);
  const libraryChanged = Boolean(libraryDraft && (
    libraryDraft.storagePoolId !== settings?.storagePoolId || libraryDraft.path !== settings?.path
  ));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading || (!processingSettings && !libraryChanged) || (libraryChanged && !libraryReady)) return;
    setSaving(true);
    setSaved(false);
    setSaveError(null);
    try {
      if (libraryDraft && libraryChanged) {
        const nextSettings = await onLibrarySettingsChange(libraryDraft);
        setLibraryDraft(photoLibraryDraft(nextSettings));
      }
      if (processingSettings) await onSettingsChange(draft);
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  function chooseLibrary(selection: StorageFileSelection) {
    setLibraryDraft({ storagePoolId: selection.storagePoolId, path: selection.path });
    setPickerOpen(false);
    setSaved(false);
    setSaveError(null);
  }

  return (
    <>
      <form className="settings-form" onSubmit={(event) => void submit(event)} onChange={() => setSaved(false)}>
        <div className="settings-content-body">
          <div className="settings-page-grid">
            <PhotosSemanticSettingsCard />
            <Section className="settings-section-card" title={t("settings.photos.libraryTitle")} description={t("settings.photos.libraryDescription")}>
              {!libraryReady ? libraryLoading ? <PanelContentSkeleton /> : null : <>
                <dl className="settings-summary-list settings-photo-context">
                  <div>
                    <dt>{t("settings.photos.storagePool")}</dt>
                    <dd>{selectedPool?.name ?? libraryDraft?.storagePoolId ?? t("settings.photos.notConfigured")}</dd>
                  </div>
                  <div>
                    <dt>{t("settings.photos.libraryPath")}</dt>
                    <dd className={libraryDraft ? "is-mono" : undefined}>
                      {libraryDraft?.path ?? t("settings.photos.notConfigured")}
                    </dd>
                  </div>
                </dl>
                <div className="settings-photo-library-actions">
                  <UiButton variant="secondary"
                    className="secondary-button"
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    disabled={loading || saving || storagePools.length === 0}
                  >
                    <Folder aria-hidden="true" size={15} />
                    <span>{settings ? t("settings.photos.changeDirectory") : t("settings.photos.chooseDirectory")}</span>
                  </UiButton>
                </div>
                {storagePools.length === 0 && !loading ? (
                  <Notice className="settings-inline-alert" role="alert" tone="warning" icon={<AlertTriangle aria-hidden="true" size={15} />}>
                    <span>{t("settings.photos.noStoragePools")}</span>
                  </Notice>
                ) : null}
                {libraryChanged ? (
                  <p className="settings-photo-pending" role="status">
                    <Check aria-hidden="true" size={15} />
                    <span>{t("settings.photos.pendingSave")}</span>
                  </p>
                ) : statusLoading ? <span role="status">{t("common.states.loading")}</span> : hasStatusProblem ? (
                  <Notice className="settings-inline-alert" role="alert" tone={status?.error ? "danger" : "warning"} icon={<AlertTriangle aria-hidden="true" size={15} />}>
                    <span>{status?.error ?? stateLabel}</span>
                  </Notice>
                ) : null}
              </>}
            </Section>

            {!processingReady ? processingLoading ? <PanelContentSkeleton /> : null : <>
              <Section className="settings-section-card" title={t("settings.photos.mapTitle")}>
                <div className="settings-switch-row">
                  <div className="settings-proxy-summary">
                    <strong className="help-label">
                      {t("settings.photos.mapDownloadUseProxy")}
                      <HelpTip label={t("settings.photos.mapDownloadUseProxy")} content={t("settings.photos.mapDownloadProxyHelp")} />
                    </strong>
                    <span role={proxyUnavailable ? "alert" : undefined}>
                      {proxyLoading ? t("common.states.loading") : proxyUnavailable ? t("settings.photos.proxyUnavailable")
                        : proxyConfigured && proxy ? systemProxyUrl(proxy) : t("settings.photos.proxyMissing")}
                    </span>
                  </div>
                  <Switch
                    checked={draft.mapDownloadUseProxy}
                    ariaLabel={t("settings.photos.mapDownloadUseProxy")}
                    disabled={loading || saving || !processingSettings || (!draft.mapDownloadUseProxy && (proxyLoading || !proxyConfigured))}
                    onCheckedChange={(checked) => {
                      setDraft((current) => ({ ...current, mapDownloadUseProxy: checked }));
                      setSaved(false);
                      setSaveError(null);
                    }}
                  />
                </div>
                <div className="settings-card-actions">
                  <UiButton variant="secondary" className="secondary-button" type="button" onClick={onOpenProxy} disabled={saving}>
                    {t("settings.photos.configureProxy")}
                  </UiButton>
                </div>
              </Section>

              <Section className="settings-section-card" title={t("settings.photos.processingTitle")} description={t("settings.photos.processingDescription")}>
                <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving || !processingSettings}>
                  <SettingsNumberField label={t("settings.photos.processingConcurrency")} value={draft.processingConcurrency} min={1} max={4} onChange={(value) => setDraft((current) => ({ ...current, processingConcurrency: value ?? 1 }))} />
                  <SettingsNumberField label={t("settings.photos.scanIntervalMs")} value={draft.scanIntervalMs} min={60_000} max={86_400_000} step={60_000} onChange={(value) => setDraft((current) => ({ ...current, scanIntervalMs: value ?? 60_000 }))} />
                  <SettingsNumberField label={t("settings.photos.commandTimeoutMs")} value={draft.commandTimeoutMs} min={5_000} max={900_000} step={1_000} onChange={(value) => setDraft((current) => ({ ...current, commandTimeoutMs: value ?? 5_000 }))} />
                </fieldset>
              </Section>

              <Section className="settings-section-card" title={t("settings.photos.retryPolicyTitle")} description={t("settings.photos.retryPolicyDescription")}>
                <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving || !processingSettings}>
                  <SettingsNumberField label={t("settings.photos.maxAutoRetries")} value={draft.maxAutoRetries} min={0} max={20} onChange={(value) => setDraft((current) => ({ ...current, maxAutoRetries: value ?? 0 }))} />
                  <SettingsNumberField label={t("settings.photos.retryBaseDelayMs")} value={draft.retryBaseDelayMs} min={500} max={1_800_000} step={500} onChange={(value) => setDraft((current) => ({ ...current, retryBaseDelayMs: value ?? 500 }))} />
                  <SettingsNumberField label={t("settings.photos.retryMaxDelayMs")} value={draft.retryMaxDelayMs} min={draft.retryBaseDelayMs} max={1_800_000} step={1_000} onChange={(value) => setDraft((current) => ({ ...current, retryMaxDelayMs: value ?? current.retryBaseDelayMs }))} />
                </fieldset>
              </Section>

              <Section className="settings-section-card" title={t("settings.photos.resourceLimitsTitle")} description={t("settings.photos.resourceLimitsDescription")}>
                <fieldset className="settings-field-grid settings-download-fields" disabled={loading || saving || !processingSettings}>
                  <SettingsNumberField label={t("settings.photos.maxFileSizeBytes")} value={draft.maxFileSizeBytes} min={1024 ** 2} max={1024 ** 4} step={1024 ** 2} onChange={(value) => setDraft((current) => ({ ...current, maxFileSizeBytes: value ?? 1024 ** 2 }))} />
                  <SettingsNumberField label={t("settings.photos.maxXmpSizeBytes")} value={draft.maxXmpSizeBytes} min={1024} max={64 * 1024 ** 2} step={1024} onChange={(value) => setDraft((current) => ({ ...current, maxXmpSizeBytes: value ?? 1024 }))} />
                  <SettingsNumberField label={t("settings.photos.maxIntermediateBytes")} value={draft.maxIntermediateBytes} min={64 * 1024 ** 2} max={8 * 1024 ** 3} step={1024 ** 2} onChange={(value) => setDraft((current) => ({ ...current, maxIntermediateBytes: value ?? 64 * 1024 ** 2 }))} />
                  <SettingsNumberField label={t("settings.photos.minFreeSpaceBytes")} value={draft.minFreeSpaceBytes} min={0} max={1024 ** 4} step={1024 ** 2} onChange={(value) => setDraft((current) => ({ ...current, minFreeSpaceBytes: value ?? 0 }))} />
                  <SettingsNumberField label={t("settings.photos.maxDecodedPixels")} value={draft.maxDecodedPixels} min={1_000_000} max={268_402_689} onChange={(value) => setDraft((current) => ({ ...current, maxDecodedPixels: value ?? 1_000_000 }))} />
                </fieldset>
              </Section>
            </>}
          </div>
        </div>

        <footer className="settings-actions">
          <span role={saveError ? "alert" : "status"}>
            {saving
              ? t("common.actions.saving")
              : saveError
                ? saveError
                : saved
                  ? t("settings.photos.saved")
                  : !loading && !processingSettings && !libraryChanged
                    ? t("common.states.unavailable")
                    : null}
          </span>
          <div>
            <UiButton variant="secondary" className="secondary-button" type="button" onClick={onClose} disabled={saving}>{t("common.actions.cancel")}</UiButton>
            <UiButton variant="primary" className="primary-button" type="submit" disabled={loading || saving || (!processingSettings && !libraryChanged)} aria-busy={saving || undefined}>
              {saving ? <LoaderCircle aria-hidden="true" size={14} className="is-spinning" /> : <Check aria-hidden="true" size={14} />}
              {t("common.actions.saveChanges")}
            </UiButton>
          </div>
        </footer>
      </form>
      {pickerOpen ? (
        <StorageFilePickerDialog
          pools={storagePools}
          initialPoolId={selectedPool?.id ?? storagePools[0]?.id ?? ""}
          locale={locale}
          mode="directory"
          directoryPurpose="photoLibrary"
          {...(selectedPool && libraryDraft?.path ? { initialPath: libraryDraft.path } : {})}
          onCancel={() => setPickerOpen(false)}
          onSelect={chooseLibrary}
          {...(onRequestCreateFolder ? { onRequestCreateFolder } : {})}
        />
      ) : null}
    </>
  );
}

type PhotoLibraryDraft = Pick<PhotoLibrarySettings, "storagePoolId" | "path">;
type PhotoSettingsDraft = Omit<PhotoProcessingSettings, "updatedAt">;

function photoLibraryDraft(settings: PhotoLibrarySettings | null): PhotoLibraryDraft | null {
  return settings ? { storagePoolId: settings.storagePoolId, path: settings.path } : null;
}

function photoSettingsDraft(settings: PhotoProcessingSettings | null): PhotoSettingsDraft {
  if (settings) {
    const { updatedAt: _updatedAt, ...draft } = settings;
    return draft;
  }
  return {
    mapDownloadUseProxy: false,
    processingConcurrency: 1,
    scanIntervalMs: 1_800_000,
    maxAutoRetries: 5,
    retryBaseDelayMs: 2_000,
    retryMaxDelayMs: 300_000,
    commandTimeoutMs: 120_000,
    maxFileSizeBytes: 512 * 1024 ** 2,
    maxXmpSizeBytes: 16 * 1024 ** 2,
    maxIntermediateBytes: 2 * 1024 ** 3,
    minFreeSpaceBytes: 0,
    maxDecodedPixels: 268_402_689
  };
}
