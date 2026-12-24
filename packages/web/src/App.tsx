/**
 * [INPUT]: 依赖 Web 服务接口、设置资源与 Agent 事件流。
 * [OUTPUT]: 提供应用状态、工作区与设置交互。
 * [POS]: Web 应用组合层；持有跨页面上传、通知与 Agent 状态。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { AppearanceProvider, Button as UiButton } from "@cyberos/ui";
import { PhotoUploadsProvider } from "./components/workspace/PhotoUploads.js";
import { getMusicPlayer } from "./lib/music-api.js";
import { MusicTakeoverDialog, MusicProvider } from "./components/music/MusicProvider.js";
import { PlaybackBar } from "./components/playback/PlaybackBar.js";
import { PlaybackMenu } from "./components/playback/PlaybackMenu.js";
import { VoiceButton, VoiceDrawer } from "./components/voice/VoiceDrawer.js";
import { useVoiceHistory, voiceState } from "./components/voice/useVoiceHistory.js";
import { PlaybackProvider, usePlayback } from "./components/playback/PlaybackProvider.js";
import { BrowserPlayer } from "./components/playback/BrowserPlayer.js";
import { FormEvent, KeyboardEvent, PointerEvent, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CircleAlert, CircleCheck, X } from "lucide-react";
import { MobileAppScope, MobileNavigationProvider, useMobileNavigation } from "./mobile/MobileNavigation.js";
import { MobileDock, MobileHome, useMobileConnection } from "./mobile/MobileHome.js";
import { isWorkspacePanelId } from "./mobile/apps.js";
import { readStoredWorkspacePanel, writeStoredWorkspacePanel, type WorkspacePanelId } from "./lib/workspace-panel-settings.js";
import {
  decideCapabilityApproval,
  getApprovals,
  getDockerOperations,
  getVmOperations,
  getFileBlobUrl,
  getFileVideoUrl,
  getFileBatches,
  getOperations,
  getSessions,
  getSystemNetwork,
  getSystemStorage,
  getNotifications,
  requestSystemPower,
  rollbackOperation,
  requestReindex,
  saveDockerSettings,
  saveVmSettings,
  savePhotoLibrarySettings,
  saveModelProviderSettings,
  saveAgentCapabilityPolicySettings,
  saveStatusScreenSettings,
  sendVodPlayerCommand,
  updateDownloadSettings,
  updateIndexerSettings,
  updatePhotoProcessingSettings,
  type FileBatch,
  type FileMeta,
  type FileOperation,
  type DockerOperation,
  type VmOperation,
  type DownloadSettings,
  type IndexerSettings,
  type SaveEditableTextResult,
  type StoragePool,
  type CapabilityApproval,
  type PhotoLibrarySettings,
  type PhotoProcessingSettings,
  type WifiStatus,
  type SystemPowerAction,
  type StorageSummary,
  type VodPlayerCommand,
  type VodPlayerStatus,
  type BluetoothStatus,
  type Session,
} from "./api.js";
import { useBrowserNotifications } from "./lib/use-browser-notifications.js";
import { useNotificationCenter } from "./lib/use-notification-center.js";
const ChatPane = lazy(() => import("./components/chat/ChatPane.js").then((module) => ({ default: module.ChatPane })));
import { NotificationCenter } from "./components/notifications/NotificationCenter.js";
import { FileEditorModal } from "./components/editor/FileEditorModal.js";
import { SettingsModal } from "./components/settings/SettingsModal.js";
import { settingsSectionResources } from "./components/settings/settings-resources.js";
import {
  WorkspacePane,
} from "./components/workspace/WorkspacePane.js";
import {
  dockerSettingsToForm,
  vmSettingsToForm,
  modelSettingsToForm,
  type SettingsSectionId
} from "./config/settings.js";
import type { AppStatus } from "./config/status.js";
import {
  readStoredLanguagePreference,
  resolveBrowserLocale,
  resolveSupportedLocale,
  writeStoredLanguagePreference,
  type LanguagePreference
} from "./i18n/locale.js";
import { ChatPaneSkeleton } from "./components/chat/ChatPaneSkeleton.js";
import { workspaceAbsolutePath } from "./lib/chat-paths.js";
import { i18n } from "./i18n/index.js";
import { toErrorMessage } from "./lib/format.js";
import { useSettingsRuntime } from "./lib/use-settings-runtime.js";
import { MIN_CHAT_WIDTH, clampSplitWidth, readStoredSplitWidth, writeStoredSplitWidth } from "./lib/layout.js";
import { useWorkspaceUploads } from "./lib/use-workspace-uploads.js";
import { useWorkspaceFilePreview } from "./lib/use-workspace-file-preview.js";
import { useAgentSessionRuntime } from "./lib/use-agent-session-runtime.js";
import { useWorkspaceFileOperations } from "./lib/use-workspace-file-operations.js";
import { useVodPlayerPolling } from "./lib/use-vod-player-polling.js";
import {
  clampPreviewFileSizeLimitBytes,
  readStoredPreviewFileSizeLimitBytes,
  writeStoredPreviewFileSizeLimitBytes
} from "./lib/preview-settings.js";
import { readStoredStoragePoolId, writeStoredStoragePoolId } from "./lib/storage-pool-settings.js";
import { scheduleToastDismissal } from "./lib/toast.js";
import { createTrailingSingleFlight } from "./lib/trailing-single-flight.js";
import { acceptVodPlayerStatus } from "./lib/vod-player-status.js";
import { useWorkspaceFileBrowser } from "./lib/use-workspace-file-browser.js";
export { isPathWithinStoragePool } from "./lib/workspace-paths.js";

const WORK_QUEUE_NOTIFICATION_DEBOUNCE_MS = 1_000;
const VOD_PLAYER_ERROR_CODES = new Set([
  "VOD_PLAYER_DISABLED",
  "VOD_PLAYER_UNAVAILABLE",
  "MPV_UNAVAILABLE",
  "DRM_UNAVAILABLE",
  "AUDIO_UNAVAILABLE",
  "PERMISSION_DENIED",
  "STORAGE_UNAVAILABLE",
  "SOURCE_CHANGED",
  "UNSUPPORTED_MEDIA",
  "PLAYBACK_FAILED",
  "COMMAND_TIMEOUT",
  "SESSION_CONFLICT",
  "INVALID_COMMAND",
  "INVALID_PATH",
  "PROTOCOL_ERROR",
  "INTERNAL"
]);

function vodPlayerErrorCode(error: unknown): NonNullable<VodPlayerStatus["errorCode"]> {
  const candidate = typeof error === "object" && error !== null && "code" in error
    ? (error as { code?: unknown }).code
    : null;
  return typeof candidate === "string" && VOD_PLAYER_ERROR_CODES.has(candidate)
    ? candidate as NonNullable<VodPlayerStatus["errorCode"]>
    : "INTERNAL";
}

export function App() {
  const { i18n: language } = useTranslation();
  return <AppearanceProvider locale={language.resolvedLanguage === "en" ? "en" : "zh-CN"}><MobileNavigationProvider><PlaybackProvider><MusicProvider><PhotoUploadsProvider><AppContent /></PhotoUploadsProvider></MusicProvider></PlaybackProvider></MobileNavigationProvider></AppearanceProvider>;
}

function AppContent() {
  const navigation = useMobileNavigation()!;
  const connection = useMobileConnection(navigation.compact);
  const [workspacePanel, setWorkspacePanel] = useState<WorkspacePanelId>(readStoredWorkspacePanel);
  const activePanel = isWorkspacePanelId(navigation.route) ? navigation.route : workspacePanel;
  const workspaceActive = !navigation.compact || isWorkspacePanelId(navigation.route);
  useEffect(() => {
    setWorkspacePanel(activePanel);
    writeStoredWorkspacePanel(activePanel);
  }, [activePanel]);
  function changePanel(panel: WorkspacePanelId) {
    setWorkspacePanel(panel);
    navigation.openApp(panel);
  }
  const playback = usePlayback();
  const [videoTakeover, setVideoTakeover] = useState<string | null>(null);
  const { t } = useTranslation();
  const [storageSummary, setStorageSummary] = useState<StorageSummary | null>(null);
  const [storageSummaryLoading, setStorageSummaryLoading] = useState(true);
  const [capabilityApprovals, setCapabilityApprovals] = useState<CapabilityApproval[]>([]);
  const [operations, setOperations] = useState<FileOperation[]>([]);
  const [fileBatches, setFileBatches] = useState<FileBatch[]>([]);
  const activeFileBatchIdsRef = useRef<Set<string>>(new Set());
  const [dockerOperations, setDockerOperations] = useState<DockerOperation[]>([]);
  const [vmOperations, setVmOperations] = useState<VmOperation[]>([]);
  const [operationsReady, setOperationsReady] = useState(false);
  const [vodPlayerBusy, setVodPlayerBusy] = useState(false);
  const [editorMeta, setEditorMeta] = useState<FileMeta | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const refreshCurrentFileListingRef = useRef<() => Promise<boolean>>(async () => false);
  const workspaceContextRef = useRef({ storagePoolId: "", currentPath: "." });
  const [status, setStatus] = useState<AppStatus>("starting");
  const statusRef = useRef<AppStatus>(status);
  statusRef.current = status;
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [warningNotice, setWarningNotice] = useState<string | null>(null);
  const {
    notifications,
    bluetoothTransfers,
    alertIncidents,
    operationUnreadCount,
    bluetoothUnreadCount,
    alertUnreadCount,
    notificationUnreadCount,
    notificationsLoading,
    refreshNotifications,
    applyNotificationList,
    readNotification,
    readAllNotifications,
    readBluetoothTransfer,
    readAllBluetoothTransfers,
    readAlertIncident,
    readAllAlertIncidents,
    acknowledgeAlertIncident
  } = useNotificationCenter({ onError: setError });
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const closeNotificationCenter = useCallback(() => setNotificationCenterOpen(false), []);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const closeVoice = useCallback(() => setVoiceOpen(false), []);
  const voiceHistory = useVoiceHistory(voiceOpen);
  const openVoice = useCallback(() => { setNotificationCenterOpen(false); setVoiceOpen(true); }, []);
  const voiceEntry = <VoiceButton mobilePrimary open={voiceOpen} unread={voiceHistory.unread} state={voiceState(voiceHistory.snapshot)} onClick={openVoice} />;
  function setMobileView(view: "chat" | "workspace") {
    if (view === "workspace") changePanel("files");
    else navigation.openApp("agent");
  }
  const [filesPanelActivationId, setFilesPanelActivationId] = useState(0);
  const [splitWidth, setSplitWidth] = useState(() => readStoredSplitWidth());
  const [resizing, setResizing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsSaveRequest = useRef<symbol | null>(null);
  const [visibleSettingsSection, setVisibleSettingsSection] = useState<SettingsSectionId | null>(null);
  const [settingsSaveError, setSettingsSaveError] = useState<{ section: SettingsSectionId; message: string } | null>(null);
  const [activeSettingsSection, setActiveSettingsSection] = useState<SettingsSectionId>("model-providers");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const {
    settingsResources,
    beginSettings,
    closeSettingsResources,
    resourceStates,
    settingsRound,
    modelSettings,
    setModelSettings,
    initialModelSettingsLoading,
    dockerSettings,
    setDockerSettings,
    vmSettings,
    setVmSettings,
    downloadSettings,
    setDownloadSettings,
    indexerSettings,
    setIndexerSettings,
    indexerStatus,
    photoSettings,
    setPhotoSettings,
    photoStatus,
    photoProcessingSettings,
    setPhotoProcessingSettings,
    systemInfo,
    statusScreenSettings,
    setStatusScreenSettings,
    statusScreenSnapshot,
    buildInfo,
    modelSettingsForm,
    setModelSettingsForm,
    toolPolicyForm,
    setToolPolicyForm,
    dockerSettingsForm,
    setDockerSettingsForm,
    vmSettingsForm,
    setVmSettingsForm,
    settingsNetwork,
    setSettingsNetwork,
    settingsBluetooth,
    setSettingsBluetooth
  } = useSettingsRuntime(settingsOpen, visibleSettingsSection);
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>(() => readStoredLanguagePreference());
  const [previewFileSizeLimitBytes, setPreviewFileSizeLimitBytes] = useState(() =>
    readStoredPreviewFileSizeLimitBytes()
  );
  const activeSessionIdRef = useRef("");
  const selectedStoragePoolIdRef = useRef("");
  const preferredStoragePoolIdRef = useRef(readStoredStoragePoolId());

  useEffect(
    () => scheduleToastDismissal(error, (notice) => {
      setError((current) => current === notice ? null : current);
    }),
    [error]
  );

  useEffect(
    () => scheduleToastDismissal(successNotice, (notice) => {
      setSuccessNotice((current) => current === notice ? null : current);
    }),
    [successNotice]
  );

  useEffect(
    () => scheduleToastDismissal(warningNotice, (notice) => {
      setWarningNotice((current) => current === notice ? null : current);
    }),
    [warningNotice]
  );
  const notificationRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notificationFileListingRefreshRef = useRef(false);
  const workQueueRefreshRef = useRef<ReturnType<typeof createTrailingSingleFlight> | null>(null);
  const storagePoolOptions = useMemo(() => {
    return (storageSummary?.pools ?? [])
      .filter((pool) => pool.status !== "offline")
      .map((pool): StoragePool => ({
        id: pool.id,
        name: pool.id,
        mountpoint: pool.mountpoint,
        path: ".",
        filesystem: pool.filesystem,
        status: pool.status
      }));
  }, [storageSummary]);
  const agentSession = useAgentSessionRuntime({
    workspaceContextRef,
    activeSessionIdRef,
    sessionRef,
    selectedStoragePoolIdRef,
    refreshCurrentFileListing: () => refreshCurrentFileListingRef.current(),
    refreshWorkQueues,
    onNotificationEvent: (event) => {
      const fileBatchId = typeof event.payload.fileBatchId === "string" ? event.payload.fileBatchId : null;
      if (
        fileBatchId
        && (event.type === "job.completed" || event.type === "job.failed" || event.type === "job.cancelled")
        && event.payload.storagePoolId === selectedStoragePoolIdRef.current
      ) {
        notificationFileListingRefreshRef.current = true;
      }
      if (notificationRefreshTimerRef.current) clearTimeout(notificationRefreshTimerRef.current);
      notificationRefreshTimerRef.current = setTimeout(() => {
        notificationRefreshTimerRef.current = null;
        const refreshFileListing = notificationFileListingRefreshRef.current;
        notificationFileListingRefreshRef.current = false;
        void Promise.all([
          refreshWorkQueues(),
          ...(refreshFileListing ? [refreshCurrentFileListingRef.current()] : [])
        ]);
      }, WORK_QUEUE_NOTIFICATION_DEBOUNCE_MS);
    },
    onSetCapabilityApprovals: setCapabilityApprovals,
    onPrepareNotificationSession: () => {
      closeSettingsResources();
      setSettingsOpen(false);
      setVoiceOpen(false);
      setNotificationCenterOpen(false);
      setEditorMeta(null);
    },
    onOpenAgent: () => navigation.openApp("agent"),
    onMobileView: setMobileView,
    statusRef,
    onStatus: setStatus,
    onError: setError,
    translate: t
  });
  const {
    sessions,
    initialSessionLoading,
    activeSessionId,
    session,
    transcript,
    transcriptPhase,
    transcriptRef,
    agentToolActivities,
    message,
    setMessage,
    composerPath,
    setComposerPath,
    messageSubmitting,
    activeJobId,
    activeJobStatus,
    retryJobId,
    reloadSessions,
    onSessionUpdate,
    selectSession,
    openBrowserNotificationSession,
    createAgent,
    deleteActiveSession,
    submitMessage,
    cancelActiveJob,
    retryInterruptedJob
  } = agentSession;
  useBrowserNotifications({
    sessionId: activeSessionId,
    chatVisible: (!navigation.compact || navigation.route === "agent") && !settingsOpen && !voiceOpen && !notificationCenterOpen && !editorMeta,
    transcriptRef,
    onOpenSession: (id) => { void openBrowserNotificationSession(id); }
  });
  const {
    selectedStoragePoolId,
    selectedStoragePool,
    currentPath,
    breadcrumbs,
    fileListingLoading,
    entries,
    gitStatus,
    selectedFilePath,
    searchQuery,
    searchOptions,
    searchResults,
    searchNextCursor,
    activeSearchQueryRef,
    setSearchQuery,
    setSearchOptions,
    setSelectedFilePath,
    setEntries,
    selectStoragePool,
    refreshFiles,
    refreshCurrentFileListing,
    submitSearch,
    applySearchFilters,
    loadMoreSearchResults,
    openWorkspacePath,
    openEntry,
    openDownloadedDirectory,
    goUp,
    goToBreadcrumb,
    goToStoragePool,
  } = useWorkspaceFileBrowser({
    storagePoolOptions,
    session,
    onStatus: setStatus,
    onError: setError,
    onWarning: setWarningNotice,
    onSessionUpdate,
    reloadSessions,
    onClearEditor: () => setEditorMeta(null),
    onClearComposerPath: () => setComposerPath(null),
    onMobileView: setMobileView,
    onFilesPanelActivate: () => setFilesPanelActivationId((current) => current + 1),
    onStoragePoolSelected: (pool) => {
      preferredStoragePoolIdRef.current = pool.id;
      writeStoredStoragePoolId(pool.id);
    },
    pathOutsideStoragePoolMessage: String(t("workspace.pathOutsideStoragePool")),
    storagePoolRequiredMessage: t("workspace.selectStoragePoolBody")
  });
  workspaceContextRef.current = { storagePoolId: selectedStoragePoolId, currentPath };
  refreshCurrentFileListingRef.current = refreshCurrentFileListing;
  const {
    requestFileRename,
    requestFileTrash,
    requestFileTransfer,
    requestFileBatch,
    cancelFileBatch,
    requestFileExtract,
    requestFolderCreateAt,
    requestFolderCreate
  } = useWorkspaceFileOperations({
    selectedStoragePoolId,
    selectedStoragePool,
    currentPath,
    selectedFilePath,
    selectedStoragePoolIdRef,
    refreshCurrentFileListing,
    refreshWorkQueues,
    setOperations,
    setSelectedFilePath,
    onStatus: setStatus,
    onError: setError,
    onSuccess: setSuccessNotice,
    translate: t
  });
  const {
    previewMeta,
    textPreview,
    previewLoading,
    previewError,
    setPreviewMeta,
    setTextPreview
  } = useWorkspaceFilePreview({
    storagePoolId: selectedStoragePoolId,
    selectedFilePath,
    previewFileSizeLimitBytes
  });
  const { vodPlayerStatus, setVodPlayerStatus } = useVodPlayerPolling({
    visible: Boolean(selectedFilePath && (!navigation.compact || navigation.route === "files"))
  });
  const activeSessionSummary = sessions.find((item) => item.id === activeSessionId);
  const blobUrl = selectedStoragePoolId && selectedFilePath
    ? getFileBlobUrl(selectedStoragePoolId, selectedFilePath)
    : "";
  const videoUrl = selectedStoragePoolId && selectedFilePath
    ? getFileVideoUrl(selectedStoragePoolId, selectedFilePath)
    : "";
  const resolvedLocale = resolveSupportedLocale(i18n.resolvedLanguage ?? i18n.language);
  const appStyle = useMemo(
    () =>
      ({
        "--chat-pane-width": `${splitWidth}px`
      }) as CSSProperties,
    [splitWidth]
  );
  const isSearchActive = useCallback(() => Boolean(activeSearchQueryRef.current), []);
  const addUploadOperation = useCallback((operation: FileOperation) => {
    setOperations((current) => [operation, ...current.filter((item) => item.id !== operation.id)].slice(0, 100));
  }, []);
  const {
    visibleUploadBatches,
    onUploadSources,
    onCancelUploadBatch
  } = useWorkspaceUploads({
    selectedStoragePoolId,
    currentPath,
    storagePoolAvailable: Boolean(selectedStoragePool),
    isSearchActive,
    translate: t,
    onOperation: addUploadOperation,
    onRefreshCurrentFileListing: async () => {
      await refreshCurrentFileListing();
    },
    onRefreshWorkQueues: refreshWorkQueues,
    onError: setError,
    onRefreshError: () => setStatus("error")
  });

  useEffect(() => {
    let active = true;
    getSystemStorage().then((storage) => {
      if (!active) {
        return;
      }
      setStorageSummary(storage);
      setStorageSummaryLoading(false);
    }).catch((nextError: unknown) => {
      if (!active) return;
      setError(toErrorMessage(nextError));
      setStatus("offline");
      setStorageSummaryLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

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

  useEffect(() => {
    if (!fileBatches.some((batch) => batch.status === "queued" || batch.status === "running")) {
      return;
    }
    const timer = window.setTimeout(() => void refreshFileBatches(), 1_000);
    return () => window.clearTimeout(timer);
  }, [fileBatches]);

  useEffect(() => {
    const previousActiveIds = activeFileBatchIdsRef.current;
    const currentActiveIds = new Set(
      fileBatches
        .filter((batch) => batch.status === "queued" || batch.status === "running")
        .map((batch) => batch.id)
    );
    const reachedTerminalState = fileBatches.some(
      (batch) => previousActiveIds.has(batch.id) && !currentActiveIds.has(batch.id)
    );
    activeFileBatchIdsRef.current = currentActiveIds;
    if (reachedTerminalState) {
      void Promise.all([refreshCurrentFileListing(), refreshNotifications()]);
    }
  }, [fileBatches]);

  useEffect(() => {
    if (!resizing) {
      return;
    }

    function handlePointerMove(event: globalThis.PointerEvent) {
      setSplitWidth(clampSplitWidth(event.clientX));
    }

    function handlePointerUp() {
      setResizing(false);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [resizing]);

  useEffect(() => {
    writeStoredSplitWidth(splitWidth);
  }, [splitWidth]);

  async function refreshStorageSummary() {
    try {
      setStorageSummary(await getSystemStorage());
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    }
  }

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
      closeSettingsResources();
      setSettingsOpen(false);
      navigation.openApp("agent");
      await selectSession(session);
    }).catch((nextError: unknown) => setError(toErrorMessage(nextError)));
  }

  useEffect(() => {
    if (!navigation.compact) return;
    if (navigation.route === "settings") {
      if (!settingsOpen) void openSettings();
    } else { closeSettingsResources(); setSettingsOpen(false); setVisibleSettingsSection(null); }
  }, [navigation.compact, navigation.route]);

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      void Promise.all([refreshWorkQueues(), reloadSessions(), refreshNotifications()]).catch((nextError: unknown) => setError(toErrorMessage(nextError)));
    };
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => { document.removeEventListener("visibilitychange", sync); window.removeEventListener("online", sync); };
  }, []);

  function openSettings(section: SettingsSectionId = "overview") {
    if (!settingsOpen) {
      beginSettings();
      setVisibleSettingsSection(null);
      setSettingsSaveError(null);
      settingsSaveRequest.current = null;
      setSettingsSaving(false);
    }
    navigation.openApp("settings");
    setActiveSettingsSection(section);
    setSettingsOpen(true);
  }

  function closeSettings() {
    closeSettingsResources();
    setVisibleSettingsSection(null);
    setSettingsOpen(false);
    if (navigation.compact) navigation.goBack();
  }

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

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const section = activeSettingsSection;
    const resource = settingsSectionResources(section)[0];
    if (settingsSaveRequest.current || !resource || resourceStates[resource].status !== "ready") return;
    const round = settingsResources.getRound();
    const request = Symbol(section);
    settingsSaveRequest.current = request;
    setSettingsSaving(true);
    setSettingsSaveError(null);
    try {
      switch (section) {
        case "status-screen": {
          if (!statusScreenSettings) return;
          const { updatedAt: _updatedAt, ...statusScreenPayload } = statusScreenSettings;
          const settings = await saveStatusScreenSettings(statusScreenPayload);
          if (!settingsResources.isCurrent(round)) return;
          setStatusScreenSettings(settings);
          break;
        }
        case "model-providers": {
          const settings = await saveModelProviderSettings({
            providerName: modelSettingsForm.providerName,
            baseUrl: modelSettingsForm.baseUrl || null,
            model: modelSettingsForm.model,
            ...(modelSettingsForm.apiKey ? { apiKey: modelSettingsForm.apiKey } : {}),
            clearApiKey: modelSettingsForm.clearApiKey
          });
          if (!settingsResources.isCurrent(round)) return;
          setModelSettings(settings);
          setModelSettingsForm(modelSettingsToForm(settings));
          break;
        }
        case "pi-agent": {
          const settings = await saveAgentCapabilityPolicySettings({ policies: toolPolicyForm.policies, fullAccess: toolPolicyForm.fullAccess });
          if (!settingsResources.isCurrent(round)) return;
          setToolPolicyForm(settings);
          break;
        }
        case "docker": {
          const settings = await saveDockerSettings({ enabled: dockerSettingsForm.enabled });
          if (!settingsResources.isCurrent(round)) return;
          setDockerSettings(settings);
          setDockerSettingsForm(dockerSettingsToForm(settings));
          break;
        }
        case "virtual-machines": {
          const settings = await saveVmSettings({ enabled: vmSettingsForm.enabled });
          if (!settingsResources.isCurrent(round)) return;
          setVmSettings(settings);
          setVmSettingsForm(vmSettingsToForm(settings));
          break;
        }
        default: return;
      }
      settingsResources.invalidate("systemInfo");
    } catch (nextError) {
      if (settingsResources.isCurrent(round)) setSettingsSaveError({ section, message: toErrorMessage(nextError) });
    } finally {
      if (settingsSaveRequest.current === request) {
        settingsSaveRequest.current = null;
        setSettingsSaving(false);
      }
    }
  }

  async function changeDownloadSettings(patch: Partial<Omit<DownloadSettings, "updatedAt">>) {
    const round = settingsResources.getRound();
    setError(null);
    try {
      const settings = await updateDownloadSettings(patch);
      if (settingsResources.isCurrent(round)) setDownloadSettings(settings);
    } catch (nextError) {
      if (settingsResources.isCurrent(round)) setError(toErrorMessage(nextError));
      throw nextError;
    }
  }

  const handleSettingsWifiStatus = useCallback((wifi: WifiStatus) => {
    setSettingsNetwork((current) => current ? {
      ...current,
      capabilities: {
        ...current.capabilities,
        backend: wifi.backend === "NetworkManager" || current.ethernet.backend === "NetworkManager" ? "NetworkManager" : wifi.backend,
        hostdReady: wifi.hostdReady || current.ethernet.hostdReady,
        canApplyConfiguration: (wifi.backend === "NetworkManager" && wifi.hostdReady) || (current.ethernet.backend === "NetworkManager" && current.ethernet.hostdReady),
        canManageWifi: wifi.backend === "NetworkManager" && wifi.hostdReady && wifi.devices.length > 0,
        canManageHotspot: wifi.backend === "NetworkManager" && wifi.hostdReady && wifi.devices.some((device) => device.capabilities.accessPoint)
      },
      wifi: { ...wifi, profiles: current.wifi.profiles }
    } : current);
  }, []);

  const handleCurrentSettingsWifiStatus = useCallback((wifi: WifiStatus) => {
    if (settingsResources.isCurrent(settingsRound)) handleSettingsWifiStatus(wifi);
  }, [handleSettingsWifiStatus, settingsResources, settingsRound]);

  const handleCurrentSettingsBluetoothStatus = useCallback((bluetooth: BluetoothStatus) => {
    if (settingsResources.isCurrent(settingsRound)) setSettingsBluetooth(bluetooth);
  }, [settingsResources, settingsRound]);

  const notifySettingsSuccess = useCallback((message: string) => {
    if (settingsResources.isCurrent(settingsRound)) setSuccessNotice(message);
  }, [settingsResources, settingsRound]);

  const notifySettingsError = useCallback((message: string) => {
    if (settingsResources.isCurrent(settingsRound)) setError(message);
  }, [settingsResources, settingsRound]);

  const refreshSettingsNetwork = useCallback(async () => {
    if (!settingsResources.isCurrent(settingsRound)) return;
    const network = await getSystemNetwork();
    if (settingsResources.isCurrent(settingsRound)) setSettingsNetwork(network);
  }, [settingsResources, settingsRound]);

  async function changeIndexerSettings(patch: Partial<Omit<IndexerSettings, "updatedAt">>) {
    const round = settingsResources.getRound();
    setError(null);
    try {
      const settings = await updateIndexerSettings(patch);
      if (settingsResources.isCurrent(round)) setIndexerSettings(settings);
    } catch (nextError) {
      if (settingsResources.isCurrent(round)) setError(toErrorMessage(nextError));
      throw nextError;
    }
  }

  async function reindexRoot(storagePoolId: string) {
    const round = settingsResources.getRound();
    setError(null);
    try {
      await requestReindex({ storagePoolId, path: ".", recursive: true });
      if (settingsResources.isCurrent(round)) {
        settingsResources.invalidate("indexerStatus");
        setSuccessNotice(String(t("settings.indexer.reindexQueued")));
      }
    } catch (nextError) {
      if (settingsResources.isCurrent(round)) setError(toErrorMessage(nextError));
      throw nextError;
    }
  }

  async function changePhotoProcessingSettings(
    patch: Partial<Omit<PhotoProcessingSettings, "updatedAt">>
  ) {
    const round = settingsResources.getRound();
    setError(null);
    try {
      const settings = await updatePhotoProcessingSettings(patch);
      if (settingsResources.isCurrent(round)) setPhotoProcessingSettings(settings);
    } catch (nextError) {
      if (settingsResources.isCurrent(round)) setError(toErrorMessage(nextError));
      throw nextError;
    }
  }

  async function changePhotoLibrarySettings(input: {
    storagePoolId: string;
    path: string;
  }): Promise<PhotoLibrarySettings> {
    const round = settingsResources.getRound();
    setError(null);
    try {
      const result = await savePhotoLibrarySettings(input);
      if (settingsResources.isCurrent(round)) {
        setPhotoSettings(result.settings);
        settingsResources.invalidate("photoStatus");
      }
      void refreshWorkQueues();
      return result.settings;
    } catch (nextError) {
      if (settingsResources.isCurrent(round)) setError(toErrorMessage(nextError));
      throw nextError;
    }
  }

  function refreshWorkQueues(): Promise<void> {
    workQueueRefreshRef.current ??= createTrailingSingleFlight(performWorkQueueRefresh);
    return workQueueRefreshRef.current.request();
  }

  async function performWorkQueueRefresh(): Promise<void> {
    const queueSessionId = activeSessionIdRef.current || null;
    const queueStoragePoolId = selectedStoragePoolIdRef.current;
    try {
      const [nextApprovals, nextOperations, nextFileBatches, nextDockerOperations, nextVmOperations, nextNotifications] = await Promise.all([
        queueSessionId ? getApprovals(queueSessionId) : Promise.resolve({ capabilityApprovals: [] }),
        getOperations(),
        getFileBatches({ storagePoolId: queueStoragePoolId }),
        getDockerOperations(),
        getVmOperations(),
        getNotifications()
      ]);
      if (queueSessionId !== (activeSessionIdRef.current || null) || queueStoragePoolId !== selectedStoragePoolIdRef.current) {
        return;
      }
      setCapabilityApprovals(nextApprovals.capabilityApprovals);
      setOperations(
        queueStoragePoolId
          ? nextOperations.filter((operation) => operation.metadata.storagePoolId === queueStoragePoolId)
          : []
      );
      setFileBatches(nextFileBatches);
      setDockerOperations(nextDockerOperations);
      setVmOperations(nextVmOperations);
      applyNotificationList(nextNotifications);
      setOperationsReady(true);
    } catch (nextError) {
      if (queueSessionId !== (activeSessionIdRef.current || null) || queueStoragePoolId !== selectedStoragePoolIdRef.current) {
        return;
      }
      setError(toErrorMessage(nextError));
    }
  }

  async function refreshFileBatches() {
    const queueStoragePoolId = selectedStoragePoolIdRef.current;
    if (!queueStoragePoolId) {
      setFileBatches([]);
      return;
    }
    try {
      const batches = await getFileBatches({
        storagePoolId: queueStoragePoolId
      });
      if (
        queueStoragePoolId === selectedStoragePoolIdRef.current
      ) {
        setFileBatches(batches);
      }
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    }
  }

  async function handleCapabilityDecision(
    approval: CapabilityApproval,
    decision: "approved" | "rejected",
    options: { confirmed?: boolean; secretInput?: Record<string, string> } = {}
  ) {
    setStatus(decision === "approved" ? "applying" : "rejecting");
    try {
      await decideCapabilityApproval(approval, decision, options);
      await Promise.all([refreshWorkQueues(), refreshFiles(), reloadSessions()]);
      if (decision === "approved") {
        setSuccessNotice(t("notifications.operationSucceeded"));
      } else {
        setWarningNotice(t("notifications.operationRejected"));
      }
      setStatus("ready");
    } catch (nextError) {
      setError(toErrorMessage(nextError));
      await Promise.all([refreshWorkQueues(), reloadSessions()]);
      setStatus("error");
    }
  }

  async function handleRollback(operation: FileOperation) {
    setStatus(operation.operation === "trash" ? "restoring" : "rolling-back");
    await rollbackOperation(operation.id);
    await Promise.all([refreshWorkQueues(), refreshFiles()]);
    setStatus("ready");
  }

  function changeLanguagePreference(preference: LanguagePreference) {
    writeStoredLanguagePreference(preference);
    setLanguagePreference(preference);
    void i18n.changeLanguage(preference === "system" ? resolveBrowserLocale() : preference);
  }

  function changePreviewFileSizeLimit(bytes: number) {
    const nextLimit = clampPreviewFileSizeLimitBytes(bytes);
    writeStoredPreviewFileSizeLimitBytes(nextLimit);
    setPreviewFileSizeLimitBytes(nextLimit);
  }

  function handleEditorSaved(result: SaveEditableTextResult) {
    if (
      result.operation.metadata.storagePoolId &&
      result.operation.metadata.storagePoolId !== selectedStoragePoolIdRef.current
    ) {
      return;
    }
    if (
      result.operation.metadata.storagePoolId &&
      result.operation.metadata.storagePoolId !== selectedStoragePoolIdRef.current
    ) {
      return;
    }
    if (result.meta.path === selectedFilePath) {
      setPreviewMeta(result.meta);
      setTextPreview(result.textPreview);
    }
    setEntries((current) =>
      current.map((entry) =>
        entry.path === result.meta.path
          ? {
              ...entry,
              sizeBytes: result.meta.sizeBytes,
              modifiedAt: result.meta.modifiedAt
            }
          : entry
      )
    );
    setOperations((current) => [result.operation, ...current.filter((operation) => operation.id !== result.operation.id)].slice(0, 100));
    void refreshCurrentFileListing().catch((nextError: unknown) => {
      setError(toErrorMessage(nextError));
    });
  }

  async function playSelectedOnVodPlayer(expectedSessionId?: string) {
    if (!selectedStoragePoolId || !selectedFilePath || previewMeta?.previewKind !== "video") {
      return;
    }
    setVodPlayerBusy(true);
    try {
      const next = await sendVodPlayerCommand({
          type: "play",
          storagePoolId: selectedStoragePoolId,
          path: selectedFilePath,
          ...(expectedSessionId ? { expectedSessionId } : {})
        });
      setVideoTakeover(null);
      setVodPlayerStatus((current) => acceptVodPlayerStatus(current, next));
    } catch (nextError) {
      if (typeof nextError === "object" && nextError !== null && "statusCode" in nextError && nextError.statusCode === 409) {
        const player = await getMusicPlayer().catch(() => null);
        if (player?.owner === "music" && player.sessionId) { setVideoTakeover(player.sessionId); return; }
      }
      setVideoTakeover(null);
      reportVodPlayerError(nextError);
    } finally {
      setVodPlayerBusy(false);
    }
  }

  function issueVodPlayerCommand(command: Exclude<VodPlayerCommand, { type: "play" }>) {
    setVodPlayerBusy(true);
    void sendVodPlayerCommand(command)
      .then((next) => setVodPlayerStatus((current) => acceptVodPlayerStatus(current, next)))
      .catch((nextError: unknown) => reportVodPlayerError(nextError))
      .finally(() => setVodPlayerBusy(false));
  }

  function retryVodPlayback() {
    if (vodPlayerStatus?.sessionId) {
      issueVodPlayerCommand({ type: "retry", sessionId: vodPlayerStatus.sessionId });
    } else {
      void playSelectedOnVodPlayer();
    }
  }

  function reportVodPlayerError(nextError: unknown) {
    const message = toErrorMessage(nextError);
    const errorCode = vodPlayerErrorCode(nextError);
    setVodPlayerStatus((current) => ({
      state: "error",
      sessionId: current?.sessionId ?? null,
      serviceInstanceId: "client-error",
      revision: 0,
      storagePoolId: selectedStoragePoolId || current?.storagePoolId || null,
      relativePath: selectedFilePath || current?.relativePath || null,
      fileName: previewMeta?.name || current?.fileName || selectedFilePath?.split("/").pop() || null,
      mediaFileId: current?.mediaFileId ?? null,
      videoOutput: current?.videoOutput ?? "drm",
      positionSeconds: current?.positionSeconds ?? 0,
      durationSeconds: current?.durationSeconds ?? null,
      volume: current?.volume ?? 100,
      retryCount: current?.retryCount ?? 0,
      nextRetryAt: null,
      audioDeviceId: current?.audioDeviceId ?? null,
      effectiveAudioDeviceId: current?.effectiveAudioDeviceId ?? null,
      audioFallbackReason: current?.audioFallbackReason ?? null,
      audioTracks: current?.audioTracks ?? [],
      subtitleTracks: current?.subtitleTracks ?? [],
      selectedAudioTrackId: current?.selectedAudioTrackId ?? null,
      selectedSubtitleTrackId: current?.selectedSubtitleTrackId ?? null,
      capabilities: current?.capabilities ?? {
        mpvAvailable: false,
        drmAvailable: false,
        audioAvailable: false,
        hardwareDecode: "unknown",
        error: message
      },
      error: message,
      errorCode,
      updatedAt: current?.updatedAt ?? new Date().toISOString()
    }));
    setError(message);
  }

  function insertWorkspacePathInComposer(relativePath: string) {
    if (!selectedStoragePool) {
      return;
    }
    setComposerPath(workspaceAbsolutePath(selectedStoragePool.mountpoint ?? "/cyberos/data", relativePath));
    setMobileView("chat");
  }

  function startResize(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    setResizing(true);
  }

  function resizeWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplitWidth((current) => clampSplitWidth(current - 24));
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplitWidth((current) => clampSplitWidth(current + 24));
    }
  }

  return (
    <main
      className={`app-shell${resizing ? " is-resizing" : ""}${navigation.compact && playback.dockVisible ? " has-playback-dock" : ""}`}
      style={appStyle}
      data-mobile-route={navigation.compact ? navigation.route : undefined}
    >
      {navigation.compact && navigation.route === "home" ? <MobileHome voiceEntry={voiceEntry} connection={connection} unreadCount={notificationUnreadCount} approvalCount={capabilityApprovals.length} onOpenApp={navigation.openApp} onOpenNotifications={openNotificationCenter} /> : null}
      <MobileAppScope.Provider value="agent">
      {!navigation.compact || navigation.route === "agent" ? <Suspense fallback={<ChatPaneSkeleton active />}>
      <ChatPane
        voiceEntry={voiceEntry}
        playbackEntry={!navigation.compact ? <PlaybackMenu onOpenBluetoothSettings={() => void openSettings("bluetooth")} /> : null}
        active={!navigation.compact || navigation.route === "agent"}
        selectedRoot={selectedStoragePool}
        activeSessionSummary={activeSessionSummary}
        sessions={sessions}
        activeSessionId={activeSessionId}
        transcript={transcript}
        transcriptPhase={transcriptPhase}
        initialDataLoading={initialSessionLoading || initialModelSettingsLoading}
        activeCapabilityApprovals={capabilityApprovals}
        agentToolActivities={agentToolActivities}
        message={message}
        composerPath={composerPath}
        status={status}
        locale={resolvedLocale}
        modelSettings={modelSettings}
        activeJobId={activeJobId}
        activeJobStatus={activeJobStatus}
        retryJobId={retryJobId}
        hasSession={Boolean(session)}
        messageSubmitting={messageSubmitting}
        transcriptRef={transcriptRef}
        onCreateAgent={() => void createAgent()}
        onDeleteSession={() => void deleteActiveSession()}
        onOpenSettings={() => void openSettings()}
        onOpenNotifications={openNotificationCenter}
        onRequestSystemPower={handleSystemPower}
        notificationUnreadCount={notificationUnreadCount}
        onSelectSession={(nextSession) => void selectSession(nextSession)}
        onApproveCapability={(approval, options) => void handleCapabilityDecision(approval, "approved", options)}
        onRejectCapability={(approval) => void handleCapabilityDecision(approval, "rejected")}
        onSubmitMessage={(event, deliveryMode) => void submitMessage(event, deliveryMode)}
        onMessageChange={setMessage}
        onClearComposerPath={() => setComposerPath(null)}
        onCancelActiveJob={() => void cancelActiveJob()}
        onRetryInterruptedJob={() => void retryInterruptedJob()}
        onOpenWorkspacePath={(path) => void openWorkspacePath(path)}
      />
      </Suspense> : null}
      </MobileAppScope.Provider>

      {error || successNotice || warningNotice ? (
        <div className="app-notification-region" aria-live="polite" aria-atomic="false">
          {error ? (
            <section key={`error:${error}`} className="app-notification" data-tone="error" role="alert">
              <AlertTriangle aria-hidden="true" size={18} />
              <div>
                <strong>{t("notifications.errorTitle")}</strong>
                <span>{error}</span>
              </div>
              <UiButton iconOnly variant="ghost"
                type="button"
                onClick={() => setError(null)}
                aria-label={t("common.actions.dismissNotification")}
                data-tooltip={t("common.actions.dismissNotification")}
              >
                <X aria-hidden="true" size={15} />
              </UiButton>
            </section>
          ) : null}
          {successNotice ? (
            <section key={`success:${successNotice}`} className="app-notification" data-tone="success" role="status">
              <CircleCheck aria-hidden="true" size={18} />
              <div>
                <strong>{t("notifications.successTitle")}</strong>
                <span>{successNotice}</span>
              </div>
              <UiButton iconOnly variant="ghost"
                type="button"
                onClick={() => setSuccessNotice(null)}
                aria-label={t("common.actions.dismissNotification")}
                data-tooltip={t("common.actions.dismissNotification")}
              >
                <X aria-hidden="true" size={15} />
              </UiButton>
            </section>
          ) : null}
          {warningNotice ? (
            <section key={`warning:${warningNotice}`} className="app-notification" data-tone="warning" role="status">
              <CircleAlert aria-hidden="true" size={18} />
              <div>
                <strong>{t("notifications.warningTitle")}</strong>
                <span>{warningNotice}</span>
              </div>
              <UiButton iconOnly variant="ghost"
                type="button"
                onClick={() => setWarningNotice(null)}
                aria-label={t("common.actions.dismissNotification")}
                data-tooltip={t("common.actions.dismissNotification")}
              >
                <X aria-hidden="true" size={15} />
              </UiButton>
            </section>
          ) : null}
        </div>
      ) : null}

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

      <MobileAppScope.Provider value={activePanel}>
      <WorkspacePane
        active={workspaceActive}
        activePanel={activePanel}
        onPanelChange={changePanel}
        storagePools={storagePoolOptions}
        storageSummaryLoading={storageSummaryLoading}
        photoLibrarySettingsUpdatedAt={photoSettings?.updatedAt ?? null}
        selectedStoragePoolId={selectedStoragePoolId}
        currentPath={currentPath}
        breadcrumbs={breadcrumbs}
        entries={entries}
        fileListingLoading={storageSummaryLoading || fileListingLoading}
        gitStatus={gitStatus}
        selectedFilePath={selectedFilePath}
        previewMeta={previewMeta}
        previewLoading={previewLoading}
        previewError={previewError}
        textPreview={textPreview}
        blobUrl={blobUrl}
        videoUrl={videoUrl}
        vodPlayerStatus={vodPlayerStatus}
        vodPlayerBusy={vodPlayerBusy}
        previewFileSizeLimitBytes={previewFileSizeLimitBytes}
        searchQuery={searchQuery}
        searchOptions={searchOptions}
        searchResults={searchResults}
        searchNextCursor={searchNextCursor}
        operations={operations}
        fileBatches={fileBatches}
        uploadBatches={visibleUploadBatches}
        dockerOperations={dockerOperations}
        vmOperations={vmOperations}
        operationsReady={operationsReady}
        locale={resolvedLocale}
        filesPanelActivationId={filesPanelActivationId}
        onSelectStoragePool={selectStoragePool}
        onOpenDownloadedDirectory={openDownloadedDirectory}
        onGoUp={goUp}
        onRefreshFiles={() => void refreshFiles()}
        onSubmitSearch={(event) => void submitSearch(event)}
        onSearchQueryChange={setSearchQuery}
        onSearchOptionsChange={setSearchOptions}
        onApplySearchFilters={applySearchFilters}
        onLoadMoreSearchResults={loadMoreSearchResults}
        onGoToBreadcrumb={goToBreadcrumb}
        onGoToStoragePool={goToStoragePool}
        onOpenEntry={openEntry}
        onOpenWorkspacePath={(path) => void openWorkspacePath(path)}
        onInsertWorkspacePath={(path) => insertWorkspacePathInComposer(path)}
        onOpenEditor={setEditorMeta}
        onPlayToVodPlayer={() => void playSelectedOnVodPlayer()}
        onVodPlayerCommand={issueVodPlayerCommand}
        onRetryVodPlayer={retryVodPlayback}
        onRequestCreateFolder={(folderName) => requestFolderCreate(folderName)}
        onRequestCreateFolderAt={(input) => requestFolderCreateAt(input)}
        onRequestRename={(entry, targetName) => requestFileRename(entry, targetName)}
        onRequestTrash={(entry) => requestFileTrash(entry)}
        onRequestTransfer={(entry, operation, targetPath) => requestFileTransfer(entry, operation, targetPath)}
        onRequestBatch={(batchEntries, operation, targetDirectory) => requestFileBatch(batchEntries, operation, targetDirectory)}
        onRequestExtract={(meta) => requestFileExtract(meta)}
        onUploadSources={(sources) => onUploadSources(sources)}
        onCancelUploadBatch={(batchId) => onCancelUploadBatch(batchId)}
        onCancelFileBatch={(batchId) => void cancelFileBatch(batchId)}
        onWorkQueuesChanged={() => {
          void refreshWorkQueues();
          void refreshStorageSummary();
        }}
        onNotifyError={setError}
        onNotifySuccess={setSuccessNotice}
        onNotifyWarning={setWarningNotice}
        onOpenDeviceSettings={(section) => void openSettings(section)}
        onOpenPhotoSettings={() => void openSettings("photos")}
        onClosePreview={() => setSelectedFilePath(null)}
        onRollback={(operation) => void handleRollback(operation)}
      />
      </MobileAppScope.Provider>

      <VoiceDrawer open={voiceOpen} onClose={closeVoice} history={voiceHistory} onOpenSession={openVoiceSession} onOpenSettings={() => void openSettings("audio")} />
      <NotificationCenter
        open={notificationCenterOpen}
        loading={notificationsLoading}
        notifications={notifications}
        bluetoothTransfers={bluetoothTransfers}
        alertIncidents={alertIncidents}
        unreadCount={notificationUnreadCount}
        operationUnreadCount={operationUnreadCount}
        bluetoothUnreadCount={bluetoothUnreadCount}
        alertUnreadCount={alertUnreadCount}
        locale={resolvedLocale}
        onClose={closeNotificationCenter}
        onRead={(id) => void readNotification(id)}
        onReadAll={() => void readAllNotifications()}
        onReadBluetooth={(id) => void readBluetoothTransfer(id)}
        onReadAllBluetooth={() => void readAllBluetoothTransfers()}
        onReadAlert={(id) => void readAlertIncident(id)}
        onReadAllAlerts={() => void readAllAlertIncidents()}
        onAcknowledgeAlert={(id) => void acknowledgeAlertIncident(id)}
      />

      {editorMeta ? (
        <FileEditorModal
          storagePoolId={selectedStoragePoolId}
          meta={editorMeta}
          locale={resolvedLocale}
          onClose={() => setEditorMeta(null)}
          onSaved={handleEditorSaved}
          onNotifyError={setError}
        />
      ) : null}

      <MobileAppScope.Provider value="settings">
      {settingsOpen && (!navigation.compact || navigation.route === "settings") ? (
        <SettingsModal
          activeSection={activeSettingsSection}
          activeSessionId={activeSessionId}
          form={modelSettingsForm}
          loading={false}
          resourceStates={resourceStates}
          onSectionVisible={setVisibleSettingsSection}
          onResourceRetry={(resource) => settingsResources.invalidate(resource)}
          saveError={settingsSaveError?.section === activeSettingsSection ? settingsSaveError.message : null}
          saving={settingsSaving}
          settings={modelSettings}
          dockerSettings={dockerSettings}
          vmSettings={vmSettings}
          downloadSettings={downloadSettings}
          indexerSettings={indexerSettings}
          indexerStatus={indexerStatus}
          storagePools={storagePoolOptions}
          photoSettings={photoSettings}
          photoStatus={photoStatus}
          photoProcessingSettings={photoProcessingSettings}
          dockerForm={dockerSettingsForm}
          vmForm={vmSettingsForm}
          systemInfo={systemInfo}
          statusScreenSettings={statusScreenSettings}
          statusScreenSnapshot={statusScreenSnapshot}
          buildInfo={buildInfo}
          buildInfoError={resourceStates.buildInfo.error}
          toolPolicyForm={toolPolicyForm}
          languagePreference={languagePreference}
          previewFileSizeLimitBytes={previewFileSizeLimitBytes}
          networkSummary={settingsNetwork}
          bluetoothStatus={settingsBluetooth}
          resolvedLocale={resolvedLocale}
          onClose={() => { closeSettings(); void reloadSessions(); }}
          onOpenVoiceSession={(sessionId) => {
            void getSessions().then(async (nextSessions) => {
              const voice = nextSessions.find((item) => item.id === sessionId);
              if (!voice) return;
              await reloadSessions();
              closeSettingsResources();
              setSettingsOpen(false);
              navigation.openApp("agent");
              await selectSession(voice);
            }).catch((nextError: unknown) => setError(toErrorMessage(nextError)));
          }}
          onRequestSystemPower={handleSystemPower}
          onStatusScreenSettingsChange={setStatusScreenSettings}
          onFormChange={setModelSettingsForm}
          onDockerFormChange={setDockerSettingsForm}
          onVmFormChange={setVmSettingsForm}
          onDownloadSettingsChange={changeDownloadSettings}
          onIndexerSettingsChange={changeIndexerSettings}
          onIndexerReindex={reindexRoot}
          onPhotoLibrarySettingsChange={changePhotoLibrarySettings}
          onPhotoProcessingSettingsChange={changePhotoProcessingSettings}
          onRequestCreateFolder={requestFolderCreateAt}
          onToolPolicyFormChange={setToolPolicyForm}
          onLanguagePreferenceChange={changeLanguagePreference}
          onPreviewFileSizeLimitChange={changePreviewFileSizeLimit}
          onWifiStatus={handleCurrentSettingsWifiStatus}
          onBluetoothStatus={handleCurrentSettingsBluetoothStatus}
          onNetworkRefresh={refreshSettingsNetwork}
          onNotifySuccess={notifySettingsSuccess}
          onNotifyError={notifySettingsError}
          onSectionChange={setActiveSettingsSection}
          onSubmit={(event) => void saveSettings(event)}
        />
      ) : null}
      </MobileAppScope.Provider>
      {videoTakeover ? <MusicTakeoverDialog title={t("music.takeoverTitle")} body={t("music.takeoverMusic")} busy={vodPlayerBusy} onCancel={() => setVideoTakeover(null)} onConfirm={() => void playSelectedOnVodPlayer(videoTakeover)} /> : null}
      {navigation.compact ? <PlaybackBar onOpenBluetoothSettings={() => void openSettings("bluetooth")} /> : null}
      {navigation.compact && navigation.route === "home" ? <MobileDock approvalCount={capabilityApprovals.length} onOpenApp={navigation.openApp} /> : null}
      <BrowserPlayer />
    </main>
  );
}
