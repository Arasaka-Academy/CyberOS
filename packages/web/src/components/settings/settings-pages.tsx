/**
 * [INPUT]: 与分类 ID 一一对应的图标、页面模块和设置运行时。
 * [OUTPUT]: 两个即时偏好页和按需加载的详情页，各页面只接收自己的 Props。
 * [POS]: 设置视图注册表，页面模块与可见资源并行加载。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { lazy, type ReactElement } from "react";
import {
  Activity, ArchiveRestore, AudioLines, BellRing, Bluetooth, Bot, ChartNoAxesCombined,
  Database, Download, Film, Folder, HardDrive, Image as ImageIcon, Images, KeyRound,
  MonitorCog, Network, Package, ScreenShare, Server, Share2, UserRound, Video, Wifi, type LucideIcon
} from "lucide-react";
import type { SettingsSectionId } from "../../config/settings.js";
import { PowerControl } from "../power/PowerControl.js";
import { PanelContentSkeleton } from "../workspace/ManagementSkeleton.js";
import { SettingsAppearancePage, SettingsFilesPage } from "./SettingsLocalPages.js";
import type { SettingsPageContext } from "./SettingsTypes.js";
import type { SettingsResourceState } from "../../lib/settings-resources.js";

interface PageProps {
  context: SettingsPageContext;
  state: "pending" | "failed" | "ready";
}

export function SettingsBodySkeleton() {
  return <div className="settings-content-body" aria-busy="true"><PanelContentSkeleton /></div>;
}

// Resolve the module even when data is pending, but never mount a form with an unready draft.
function detail<View>(
  Icon: LucideIcon,
  load: () => Promise<View>,
  render: (View: View, context: SettingsPageContext) => ReactElement
) {
  const Page = lazy(async () => {
    const View = await load();
    return {
      default: ({ context, state }: PageProps) => {
        if (state === "pending") return <SettingsBodySkeleton />;
        if (state === "failed") return null;
        return render(View, context);
      }
    };
  });
  return { Icon, Page, local: false };
}

export function resourcePending(resource: SettingsResourceState) {
  return resource.status === "loading" || resource.status === "idle";
}

function formProps({ saving, onClose, actions }: SettingsPageContext) {
  return { loading: false, saving, onClose, onSubmit: actions.saveSettings };
}

function notices({ actions }: SettingsPageContext) {
  return { onNotifySuccess: actions.notifySettingsSuccess, onNotifyError: actions.notifySettingsError };
}

export const SETTINGS_PAGES = {
  overview: detail(HardDrive, () => import("./SettingsOverviewPage.js").then(m => m.SettingsOverviewPage),
    (Page, { data, locale, onResourceRetry }) =>
      <Page systemInfo={data.systemInfo} loading={false} locale={locale} onRetry={() => onResourceRetry("systemInfo")} />),
  appearance: {
    Icon: ImageIcon, local: true,
    Page: ({ context: { preferences } }) => <SettingsAppearancePage
      languagePreference={preferences.languagePreference} onLanguagePreferenceChange={preferences.changeLanguagePreference}
    />
  },
  notifications: detail(BellRing, () => import("./SettingsNotificationsPage.js").then(m => m.SettingsNotificationsPage),
    (Page, { locale }) => <Page locale={locale} />),
  "system-profile": detail(UserRound, () => import("./SettingsSystemProfilePage.js").then(m => m.SettingsSystemProfilePage),
    (Page, { compact, onRequestSystemPower }) => <>
      <Page />
      {compact ? <section className="settings-power-section"><PowerControl labelled onRequest={onRequestSystemPower} /></section> : null}
    </>),
  version: detail(Package, () => import("./VersionSettingsPage.js").then(m => m.VersionSettingsPage),
    (Page, { data, resourceStates, locale }) =>
      <Page buildInfo={data.buildInfo} error={resourceStates.buildInfo.error} loading={false} locale={locale} />),

  wireless: detail(Wifi, () => import("./SettingsWirelessPage.js").then(m => m.SettingsWirelessPage),
    (Page, context) => <Page network={context.data.settingsNetwork} onStatus={context.actions.handleCurrentSettingsWifiStatus}
      onRefresh={context.actions.refreshSettingsNetwork} {...notices(context)} />),
  bluetooth: detail(Bluetooth, () => import("./SettingsBluetoothPage.js").then(m => m.SettingsBluetoothPage),
    (Page, context) => <Page status={context.data.settingsBluetooth} pools={context.storagePools} locale={context.locale}
      onStatus={context.actions.handleCurrentSettingsBluetoothStatus} {...notices(context)} />),
  proxy: detail(Network, () => import("./SettingsProxyPage.js").then(m => m.SettingsProxyPage),
    (Page, { actions }) => <Page onNotifySuccess={actions.notifySettingsSuccess} />),
  tailscale: detail(Network, () => import("./SettingsTailscalePage.js").then(m => m.SettingsTailscalePage),
    (Page, { actions }) => <Page onNotifySuccess={actions.notifySettingsSuccess} />),

  files: {
    Icon: Folder, local: true,
    Page: ({ context: { preferences, locale } }) => <SettingsFilesPage
      previewFileSizeLimitBytes={preferences.previewFileSizeLimitBytes} locale={locale}
      onPreviewFileSizeLimitChange={preferences.changePreviewFileSizeLimit}
    />
  },
  indexer: detail(Database, () => import("./SettingsIndexerPage.js").then(m => m.SettingsIndexerPage),
    (Page, { data, actions, resourceStates, storagePools, onClose }) => <Page
      settings={data.indexerSettings} status={resourceStates.indexerStatus.status === "ready" ? data.indexerStatus : null}
      statusLoading={resourcePending(resourceStates.indexerStatus)} storagePools={storagePools} loading={false}
      onSettingsChange={actions.changeIndexerSettings} onReindex={actions.reindexRoot} onClose={onClose}
    />),
  shares: detail(Share2, () => import("./SettingsSharesPage.js").then(m => m.SettingsSharesPage),
    (Page, context) => <Page {...notices(context)} />),
  backup: detail(ArchiveRestore, () => import("./SettingsBackupPage.js").then(m => m.SettingsBackupPage),
    (Page, { locale }) => <Page locale={locale} />),

  photos: detail(Images, () => import("./SettingsPhotosPage.js").then(m => m.SettingsPhotosPage),
    (Page, { data, actions, resourceStates, storagePools, locale, onSectionChange, onRequestCreateFolder, onClose }) => {
      const { photoLibrary, photoProcessing, photoStatus } = resourceStates;
      return <Page
        settings={photoLibrary.status === "ready" ? data.photoSettings : null}
        status={photoStatus.status === "ready" ? data.photoStatus : null}
        processingSettings={photoProcessing.status === "ready" ? data.photoProcessingSettings : null}
        libraryReady={photoLibrary.status === "ready"} processingReady={photoProcessing.status === "ready"}
        libraryLoading={resourcePending(photoLibrary)} processingLoading={resourcePending(photoProcessing)}
        statusLoading={resourcePending(photoStatus)} storagePools={storagePools} locale={locale} loading={false}
        onLibrarySettingsChange={actions.changePhotoLibrarySettings} onSettingsChange={actions.changePhotoProcessingSettings}
        onOpenProxy={() => onSectionChange("proxy")} onRequestCreateFolder={onRequestCreateFolder} onClose={onClose}
      />;
    }),
  media: detail(Film, () => import("./SettingsMediaPage.js").then(m => m.SettingsMediaPage),
    (Page, context) => <Page pools={context.storagePools} locale={context.locale} {...notices(context)}
      onOpenProxy={() => context.onSectionChange("proxy")} />),
  tv: detail(Video, () => import("./SettingsTvPage.js").then(m => m.SettingsTvPage),
    (Page, context) => <Page pools={context.storagePools} locale={context.locale} {...notices(context)} />),
  nvr: detail(Video, () => import("./SettingsNvrPage.js").then(m => m.SettingsNvrPage),
    (Page, { storagePools }) => <Page storagePools={storagePools} />),
  downloads: detail(Download, () => import("./SettingsDownloadsPage.js").then(m => m.SettingsDownloadsPage),
    (Page, { data, actions, storagePools, locale, onRequestCreateFolder, onClose }) => <Page
      settings={data.downloadSettings} loading={false} storagePools={storagePools} locale={locale}
      onRequestCreateFolder={onRequestCreateFolder} onSettingsChange={actions.changeDownloadSettings} onClose={onClose}
    />),

  "model-providers": detail(KeyRound, () => import("./SettingsModelProvidersPage.js").then(m => m.SettingsModelProvidersPage),
    (Page, context) => <Page form={context.data.modelSettingsForm} settings={context.data.modelSettings}
      onFormChange={context.data.setModelSettingsForm} {...formProps(context)} />),
  "pi-agent": detail(Bot, () => import("./SettingsToolPolicyPage.js").then(m => m.SettingsToolPolicyPage),
    (Page, context) => <Page form={context.data.toolPolicyForm} onChange={context.data.setToolPolicyForm} {...formProps(context)} />),
  mcp: detail(Server, () => import("./SettingsMcpPage.js").then(m => m.SettingsMcpPage), Page => <Page />),
  skills: detail(Package, () => import("./SettingsSkillsPage.js").then(m => m.SettingsSkillsPage),
    (Page, { activeSessionId, storagePools, locale }) => <Page activeSessionId={activeSessionId} storagePools={storagePools} locale={locale} />),
  audio: detail(AudioLines, () => import("./SettingsAudioPage.js").then(m => m.SettingsAudioPage),
    (Page, { actions, onOpenVoiceSession }) => <Page onNotifySuccess={actions.notifySettingsSuccess} onOpenVoiceSession={onOpenVoiceSession} />),

  docker: detail(Server, () => import("./SettingsDockerPage.js").then(m => m.SettingsDockerPage),
    (Page, context) => <Page form={context.data.dockerSettingsForm} onChange={context.data.setDockerSettingsForm}
      onNotifySuccess={context.actions.notifySettingsSuccess} {...formProps(context)} />),
  "virtual-machines": detail(MonitorCog, () => import("./SettingsVmPage.js").then(m => m.SettingsVmPage),
    (Page, context) => <Page form={context.data.vmSettingsForm} onChange={context.data.setVmSettingsForm} {...formProps(context)} />),
  monitoring: detail(ChartNoAxesCombined, () => import("./SettingsMonitoringPage.js").then(m => m.SettingsMonitoringPage), Page => <Page />),
  alerts: detail(BellRing, () => import("./SettingsAlertsPage.js").then(m => m.SettingsAlertsPage),
    (Page, { locale }) => <Page locale={locale} />),
  operations: detail(Activity, () => import("./SettingsOperationsPage.js").then(m => m.SettingsOperationsPage),
    (Page, { locale, onClose }) => <Page locale={locale} onClose={onClose} />),
  "status-screen": detail(ScreenShare, () => import("./SettingsStatusScreenPage.js").then(m => m.SettingsStatusScreenPage),
    (Page, { data, locale, saving, actions }) => <Page settings={data.statusScreenSettings} snapshot={data.statusScreenSnapshot}
      locale={locale} loading={false} saving={saving} onChange={data.setStatusScreenSettings} onSubmit={actions.saveSettings} />)
} satisfies Record<SettingsSectionId, { Icon: LucideIcon; local: boolean; Page: React.ComponentType<PageProps> }>;
