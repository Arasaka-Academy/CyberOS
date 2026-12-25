/**
 * [INPUT]: 应用壳层、各领域运行时及跨区域动作。
 * [OUTPUT]: 根 Provider、移动主屏、聊天、通知、分栏、工作区与全局浮层。
 * [POS]: Web 应用入口，协调共享状态和副作用，面板参数由 components/app 组合。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { AppearanceProvider, Button as UiButton } from "@cyberos/ui";
import { PhotoUploadsProvider } from "./components/workspace/PhotoUploads.js";
import { MusicProvider } from "./components/music/MusicProvider.js";
import { VoiceButton } from "./components/voice/VoiceDrawer.js";
import { useVoiceHistory, voiceState } from "./components/voice/useVoiceHistory.js";
import { PlaybackProvider, usePlayback } from "./components/playback/PlaybackProvider.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MobileNavigationProvider } from "./mobile/MobileNavigation.js";
import { MobileHome } from "./mobile/MobileHome.js";
import {
  getFileBlobUrl,
  getFileVideoUrl,
  getSessions,
  requestSystemPower,
  type FileMeta,
  type SystemPowerAction,
} from "./api.js";
import { useBrowserNotifications } from "./lib/use-browser-notifications.js";
import { useNotificationCenter } from "./lib/use-notification-center.js";
import { AppChatRegion } from "./components/app/AppChatRegion.js";
import { AppWorkspaceRegion } from "./components/app/AppWorkspaceRegion.js";
import { AppOverlayRegion } from "./components/app/AppOverlayRegion.js";
import { AppNotificationRegion } from "./components/common/AppNotificationRegion.js";
import type { AppStatus } from "./config/status.js";
import { resolveSupportedLocale } from "./i18n/locale.js";
import { workspaceAbsolutePath } from "./lib/chat-paths.js";
import { i18n } from "./i18n/index.js";
import { toErrorMessage } from "./lib/format.js";
import { useSettingsActions } from "./lib/use-settings-actions.js";
import { useSettingsOverlayRuntime } from "./lib/use-settings-overlay-runtime.js";
import { MIN_CHAT_WIDTH, clampSplitWidth } from "./lib/layout.js";
import { useWorkspaceUploads } from "./lib/use-workspace-uploads.js";
import { useWorkspaceFilePreview } from "./lib/use-workspace-file-preview.js";
import { useAgentSessionRuntime } from "./lib/use-agent-session-runtime.js";
import { useWorkspaceFileOperations } from "./lib/use-workspace-file-operations.js";
import { useVodPlayerPolling } from "./lib/use-vod-player-polling.js";
import { readStoredStoragePoolId, writeStoredStoragePoolId } from "./lib/storage-pool-settings.js";
import { scheduleToastDismissal } from "./lib/toast.js";
import { useWorkspaceFileBrowser } from "./lib/use-workspace-file-browser.js";
import { useWorkQueueRuntime } from "./lib/use-work-queue-runtime.js";
import { useVodPlayerActions } from "./lib/use-vod-player-actions.js";
import { useWorkspaceActions } from "./lib/use-workspace-actions.js";
import { useAppShellRuntime } from "./lib/use-app-shell-runtime.js";
import { useStorageSummaryRuntime } from "./lib/use-storage-summary-runtime.js";
import { useAppLifecycleSync } from "./lib/use-app-lifecycle-sync.js";
import { useAppPreferences } from "./lib/use-app-preferences.js";
export { isPathWithinStoragePool } from "./lib/workspace-paths.js";

export function App() {
  const { i18n: language } = useTranslation();
  return (
    <AppearanceProvider locale={language.resolvedLanguage === "en" ? "en" : "zh-CN"}>
      <MobileNavigationProvider>
        <PlaybackProvider>
          <MusicProvider>
            <PhotoUploadsProvider>
              <AppContent />
            </PhotoUploadsProvider>
          </MusicProvider>
        </PlaybackProvider>
      </MobileNavigationProvider>
    </AppearanceProvider>
  );
}

function useAppNotice() {
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => scheduleToastDismissal(notice, (expired) => {
    setNotice((current) => current === expired ? null : current);
  }), [notice]);
  return [notice, setNotice] as const;
}

function AppContent() {
  const {
    navigation,
    connection,
    activePanel,
    workspaceActive,
    changePanel,
    setMobileView,
    filesPanelActivationId,
    activateFilesPanel,
    splitWidth,
    resizing,
    appStyle,
    startResize,
    resizeWithKeyboard
  } = useAppShellRuntime();
  const playback = usePlayback();
  const { t } = useTranslation();
  const [editorMeta, setEditorMeta] = useState<FileMeta | null>(null);
  const closeEditor = useCallback(() => setEditorMeta(null), []);
  const refreshCurrentFileListingRef = useRef<() => Promise<boolean>>(async () => false);
  const workspaceContextRef = useRef({ storagePoolId: "", currentPath: "." });
  const [status, setStatus] = useState<AppStatus>("starting");
  const statusRef = useRef<AppStatus>(status);
  statusRef.current = status;
  const [error, setError] = useAppNotice();
  const [successNotice, setSuccessNotice] = useAppNotice();
  const [warningNotice, setWarningNotice] = useAppNotice();
  const notificationCenter = useNotificationCenter({ onError: setError });
  const { notificationUnreadCount, refreshNotifications, applyNotificationList } = notificationCenter;
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const closeNotificationCenter = useCallback(() => setNotificationCenterOpen(false), []);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const closeVoice = useCallback(() => setVoiceOpen(false), []);
  const voiceHistory = useVoiceHistory(voiceOpen);
  const openVoice = useCallback(() => { setNotificationCenterOpen(false); setVoiceOpen(true); }, []);
  const voiceEntry = <VoiceButton mobilePrimary open={voiceOpen} unread={voiceHistory.unread} state={voiceState(voiceHistory.snapshot)} onClick={openVoice} />;
  const settingsOverlay = useSettingsOverlayRuntime(navigation);
  const {
    settingsRuntime, settingsOpen, settingsSaveRequest, setSettingsSaveError,
    activeSettingsSection, setSettingsSaving, openSettings, closeSettings, hideSettings
  } = settingsOverlay;
  const preferences = useAppPreferences();
  const { previewFileSizeLimitBytes } = preferences;
  const {
    storageSummaryLoading,
    storagePoolOptions,
    refreshStorageSummary
  } = useStorageSummaryRuntime({
    onError: setError,
    onStatus: setStatus
  });
  const activeSessionIdRef = useRef("");
  const selectedStoragePoolIdRef = useRef("");
  const preferredStoragePoolIdRef = useRef(readStoredStoragePoolId());

  const workQueue = useWorkQueueRuntime({
    activeSessionIdRef,
    selectedStoragePoolIdRef,
    refreshCurrentFileListingRef,
    refreshNotifications,
    applyNotificationList,
    onError: setError
  });
  const {
    capabilityApprovals, setCapabilityApprovals, recordOperation, refreshWorkQueues,
    handleNotificationEvent, clearPendingNotificationRefresh
  } = workQueue;
  const settingsActions = useSettingsActions({
    settings: settingsRuntime,
    activeSettingsSection,
    settingsSaveRequest,
    setSettingsSaving,
    setSettingsSaveError,
    setError,
    setSuccessNotice,
    refreshWorkQueues,
    translate: t
  });
  const agentSession = useAgentSessionRuntime({
    workspaceContextRef,
    activeSessionIdRef,
    refreshWorkQueues,
    onNotificationEvent: handleNotificationEvent,
    onSetCapabilityApprovals: setCapabilityApprovals,
    onPrepareNotificationSession: () => {
      hideSettings();
      setVoiceOpen(false);
      setNotificationCenterOpen(false);
      closeEditor();
    },
    onOpenAgent: () => navigation.openApp("agent"),
    onMobileView: setMobileView,
    statusRef,
    onStatus: setStatus,
    onError: setError,
    translate: t
  });
  const {
    activeSessionId, session, transcriptRef, setComposerPath,
    reloadSessions, onSessionUpdate, selectSession, openBrowserNotificationSession
  } = agentSession;
  const chatActive = !navigation.compact || navigation.route === "agent";
  useBrowserNotifications({
    sessionId: activeSessionId,
    chatVisible: chatActive && !settingsOpen && !voiceOpen && !notificationCenterOpen && !editorMeta,
    transcriptRef,
    onOpenSession: (id) => { void openBrowserNotificationSession(id); }
  });
  useEffect(() => {
    clearPendingNotificationRefresh();
  }, [activeSessionId, clearPendingNotificationRefresh]);
  const files = useWorkspaceFileBrowser({
    storagePoolOptions,
    session,
    selectedStoragePoolIdRef,
    onStatus: setStatus,
    onError: setError,
    onWarning: setWarningNotice,
    onSessionUpdate,
    reloadSessions,
    onClearEditor: closeEditor,
    onClearComposerPath: () => setComposerPath(null),
    onMobileView: setMobileView,
    onFilesPanelActivate: activateFilesPanel,
    onStoragePoolSelected: (pool) => {
      preferredStoragePoolIdRef.current = pool.id;
      writeStoredStoragePoolId(pool.id);
    },
    pathOutsideStoragePoolMessage: String(t("workspace.pathOutsideStoragePool")),
    storagePoolRequiredMessage: t("workspace.selectStoragePoolBody")
  });
  const {
    selectedStoragePoolId, selectedStoragePool, currentPath, selectedFilePath, activeSearchQueryRef,
    setSelectedFilePath, setEntries, selectStoragePool, refreshFiles, refreshCurrentFileListing
  } = files;
  workspaceContextRef.current = { storagePoolId: selectedStoragePoolId, currentPath };
  refreshCurrentFileListingRef.current = refreshCurrentFileListing;
  const fileOperations = useWorkspaceFileOperations({
    selectedStoragePoolId,
    selectedStoragePool,
    currentPath,
    selectedFilePath,
    selectedStoragePoolIdRef,
    refreshCurrentFileListing,
    refreshWorkQueues,
    onOperation: recordOperation,
    setSelectedFilePath,
    onStatus: setStatus,
    onError: setError,
    onSuccess: setSuccessNotice,
    translate: t
  });
  const preview = useWorkspaceFilePreview({
    storagePoolId: selectedStoragePoolId,
    selectedFilePath,
    previewFileSizeLimitBytes
  });
  const {
    handleCapabilityDecision,
    handleRollback,
    handleEditorSaved
  } = useWorkspaceActions({
    selectedStoragePoolIdRef,
    selectedFilePath,
    setPreviewMeta: preview.setPreviewMeta,
    setTextPreview: preview.setTextPreview,
    setEntries,
    onOperation: recordOperation,
    refreshCurrentFileListing,
    refreshFiles,
    refreshWorkQueues,
    reloadSessions,
    setStatus,
    setError,
    setSuccessNotice,
    setWarningNotice,
    translate: t
  });
  const { vodPlayerStatus, setVodPlayerStatus } = useVodPlayerPolling({
    visible: Boolean(selectedFilePath && (!navigation.compact || navigation.route === "files"))
  });
  const vod = useVodPlayerActions({
    selectedStoragePoolId,
    selectedFilePath,
    previewMeta: preview.previewMeta,
    vodPlayerStatus,
    setVodPlayerStatus,
    setError
  });
  const { videoTakeover } = vod;
  const blobUrl = selectedStoragePoolId && selectedFilePath
    ? getFileBlobUrl(selectedStoragePoolId, selectedFilePath)
    : "";
  const videoUrl = selectedStoragePoolId && selectedFilePath
    ? getFileVideoUrl(selectedStoragePoolId, selectedFilePath)
    : "";
  const resolvedLocale = resolveSupportedLocale(i18n.resolvedLanguage ?? i18n.language);
  const isSearchActive = useCallback(() => Boolean(activeSearchQueryRef.current), []);
  const uploads = useWorkspaceUploads({
    selectedStoragePoolId,
    currentPath,
    storagePoolAvailable: Boolean(selectedStoragePool),
    isSearchActive,
    translate: t,
    onOperation: recordOperation,
    onRefreshCurrentFileListing: async () => {
      await refreshCurrentFileListing();
    },
    onRefreshWorkQueues: refreshWorkQueues,
    onError: setError,
    onRefreshError: () => setStatus("error")
  });

  useEffect(() => {
    if (storageSummaryLoading || selectedStoragePoolId || storagePoolOptions.length === 0) {
      return;
    }

    const preferredPool = storagePoolOptions.find((pool) => pool.id === preferredStoragePoolIdRef.current);
    selectStoragePool(preferredPool?.id ?? storagePoolOptions[0]!.id);
  }, [selectedStoragePoolId, storagePoolOptions, storageSummaryLoading]);

  useEffect(() => {
    void refreshWorkQueues();
  }, [selectedStoragePoolId, session?.id]);

  function openNotificationCenter() {
    setVoiceOpen(false);
    setNotificationCenterOpen(true);
    void refreshNotifications(true);
  }

  function openVoiceSession(sessionId: string) {
    void getSessions().then(async (nextSessions) => {
      const session = nextSessions.find((item) => item.id === sessionId);
      if (!session) return;
      await reloadSessions();
      hideSettings();
      navigation.openApp("agent");
      await selectSession(session);
    }).catch((nextError: unknown) => setError(toErrorMessage(nextError)));
  }

  useAppLifecycleSync({
    refreshWorkQueues,
    reloadSessions,
    refreshNotifications,
    onError: setError,
    toErrorMessage
  });

  async function handleSystemPower(action: SystemPowerAction): Promise<boolean> {
    setError(null);
    setSuccessNotice(null);
    try {
      await requestSystemPower(action);
      setSuccessNotice(t(`power.accepted.${action}`));
      return true;
    } catch (nextError) {
      setError(toErrorMessage(nextError));
      return false;
    }
  }

  function insertWorkspacePathInComposer(relativePath: string) {
    if (!selectedStoragePool) {
      return;
    }
    setComposerPath(workspaceAbsolutePath(selectedStoragePool.mountpoint ?? "/cyberos/data", relativePath));
    setMobileView("chat");
  }

  const openBluetoothSettings = () => openSettings("bluetooth");
  const dock = { approvalCount: capabilityApprovals.length, onOpenApp: navigation.openApp };

  return (
    <main
      className={`app-shell${resizing ? " is-resizing" : ""}${navigation.compact && playback.dockVisible ? " has-playback-dock" : ""}`}
      style={appStyle}
      data-mobile-route={navigation.compact ? navigation.route : undefined}
    >
      {navigation.compact && navigation.route === "home" ? (
        <MobileHome
          {...dock}
          voiceEntry={voiceEntry}
          connection={connection}
          unreadCount={notificationUnreadCount}
          onOpenNotifications={openNotificationCenter}
        />
      ) : null}
      <AppChatRegion
        active={chatActive}
        compact={navigation.compact}
        agent={agentSession}
        voiceEntry={voiceEntry}
        selectedRoot={selectedStoragePool}
        activeCapabilityApprovals={capabilityApprovals}
        status={status}
        locale={resolvedLocale}
        modelSettings={settingsRuntime.modelSettings}
        initialModelSettingsLoading={settingsRuntime.initialModelSettingsLoading}
        notificationUnreadCount={notificationUnreadCount}
        onOpenSettings={() => openSettings()}
        onOpenBluetoothSettings={openBluetoothSettings}
        onOpenNotifications={openNotificationCenter}
        onRequestSystemPower={handleSystemPower}
        onCapabilityDecision={handleCapabilityDecision}
        onOpenWorkspacePath={(path) => void files.openWorkspacePath(path)}
      />

      <AppNotificationRegion
        error={error}
        successNotice={successNotice}
        warningNotice={warningNotice}
        onDismissError={() => setError(null)}
        onDismissSuccess={() => setSuccessNotice(null)}
        onDismissWarning={() => setWarningNotice(null)}
      />

      <UiButton variant="ghost"
        className="split-handle"
        type="button"
        role="separator"
        aria-orientation="vertical"
        aria-label={t("common.actions.resizePanes")}
        aria-valuemin={MIN_CHAT_WIDTH}
        aria-valuemax={clampSplitWidth(Number.POSITIVE_INFINITY)}
        aria-valuenow={splitWidth}
        onPointerDown={startResize}
        onKeyDown={resizeWithKeyboard}
      />

      <AppWorkspaceRegion
        active={workspaceActive}
        activePanel={activePanel}
        onPanelChange={changePanel}
        storagePools={storagePoolOptions}
        storageSummaryLoading={storageSummaryLoading}
        photoLibrarySettingsUpdatedAt={settingsRuntime.photoSettings?.updatedAt ?? null}
        files={files}
        fileOperations={fileOperations}
        preview={preview}
        uploads={uploads}
        queue={workQueue}
        vod={vod}
        blobUrl={blobUrl}
        videoUrl={videoUrl}
        vodPlayerStatus={vodPlayerStatus}
        previewFileSizeLimitBytes={previewFileSizeLimitBytes}
        locale={resolvedLocale}
        filesPanelActivationId={filesPanelActivationId}
        onInsertWorkspacePath={insertWorkspacePathInComposer}
        onOpenEditor={setEditorMeta}
        onWorkQueuesChanged={() => {
          void refreshWorkQueues();
          void refreshStorageSummary();
        }}
        onNotifyError={setError}
        onNotifySuccess={setSuccessNotice}
        onNotifyWarning={setWarningNotice}
        onOpenDeviceSettings={(section) => void openSettings(section)}
        onOpenPhotoSettings={() => void openSettings("photos")}
        onRollback={(operation) => void handleRollback(operation)}
      />

      <AppOverlayRegion
        compact={navigation.compact}
        route={navigation.route}
        dock={dock}
        voice={{
          open: voiceOpen,
          onClose: closeVoice,
          history: voiceHistory,
          onOpenSession: openVoiceSession,
          onOpenSettings: () => openSettings("audio")
        }}
        notifications={notificationCenter}
        notificationCenterOpen={notificationCenterOpen}
        onCloseNotifications={closeNotificationCenter}
        editor={editorMeta ? {
          storagePoolId: selectedStoragePoolId,
          meta: editorMeta,
          onClose: closeEditor,
          onSaved: handleEditorSaved,
          onNotifyError: setError
        } : null}
        settings={settingsOverlay}
        actions={settingsActions}
        preferences={preferences}
        locale={resolvedLocale}
        activeSessionId={activeSessionId}
        storagePools={storagePoolOptions}
        onCloseSettings={() => { closeSettings(); void reloadSessions(); }}
        onRequestCreateFolder={fileOperations.requestFolderCreateAt}
        onRequestSystemPower={handleSystemPower}
        takeover={videoTakeover ? {
          title: t("music.takeoverTitle"),
          body: t("music.takeoverMusic"),
          busy: vod.vodPlayerBusy,
          onCancel: () => vod.setVideoTakeover(null),
          onConfirm: () => void vod.playSelectedOnVodPlayer(videoTakeover)
        } : null}
        onOpenBluetoothSettings={openBluetoothSettings}
      />
    </main>
  );
}
