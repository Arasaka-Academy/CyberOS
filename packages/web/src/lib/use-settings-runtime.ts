/**
 * [INPUT]: 依赖设置资源 API、设置表单转换和当前可见设置页面。
 * [OUTPUT]: 提供设置资源、草稿表单和可见页面轮询状态。
 * [POS]: 设置领域运行时边界，保存命令仍由 AppShell 编排。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getAgentCapabilityPolicySettings,
  getBuildInfo,
  getDockerSettings,
  getDownloadSettings,
  getIndexerOverview,
  getIndexerSettings,
  getModelProviderSettings,
  getPhotoLibrarySettings,
  getPhotoProcessingSettings,
  getPhotoStatus,
  getStatusScreenSettings,
  getStatusScreenSnapshot,
  getSystemBluetooth,
  getSystemInfo,
  getSystemNetwork,
  getVmSettings,
  type BluetoothStatus,
  type BuildInfo,
  type DockerSettings,
  type DownloadSettings,
  type IndexerOverview,
  type IndexerSettings,
  type ModelProviderSettings,
  type NetworkSummary,
  type PhotoLibrarySettings,
  type PhotoLibraryStatus,
  type PhotoProcessingSettings,
  type StatusScreenSettings,
  type StatusScreenSnapshot,
  type SystemInfo,
  type VmSettings
} from "../api.js";
import {
  defaultToolPolicyForm,
  dockerSettingsToForm,
  modelSettingsToForm,
  vmSettingsToForm,
  type DockerSettingsFormState,
  type ModelProviderFormState,
  type SettingsSectionId,
  type ToolPolicyFormState,
  type VmSettingsFormState
} from "../config/settings.js";
import {
  SettingsResourceStore,
  settingsSectionResources,
  shareInFlight,
  type SettingsResourceKey
} from "../components/settings/settings-resources.js";
import { toErrorMessage } from "./format.js";

export function useSettingsRuntime(
  settingsOpen: boolean,
  visibleSettingsSection: SettingsSectionId | null
) {
  const [settingsResources] = useState(() => new SettingsResourceStore(toErrorMessage));
  const resourceStates = useSyncExternalStore(settingsResources.subscribe, settingsResources.getSnapshot);
  const settingsRound = settingsResources.getRound();
  const [readModelProviders] = useState(() => shareInFlight(getModelProviderSettings));
  const [modelSettings, setModelSettings] = useState<ModelProviderSettings | null>(null);
  const [initialModelSettingsLoading, setInitialModelSettingsLoading] = useState(true);
  const [dockerSettings, setDockerSettings] = useState<DockerSettings | null>(null);
  const [vmSettings, setVmSettings] = useState<VmSettings | null>(null);
  const [downloadSettings, setDownloadSettings] = useState<DownloadSettings | null>(null);
  const [indexerSettings, setIndexerSettings] = useState<IndexerSettings | null>(null);
  const [indexerStatus, setIndexerStatus] = useState<IndexerOverview | null>(null);
  const [photoSettings, setPhotoSettings] = useState<PhotoLibrarySettings | null>(null);
  const [photoStatus, setPhotoStatus] = useState<PhotoLibraryStatus | null>(null);
  const [photoProcessingSettings, setPhotoProcessingSettings] = useState<PhotoProcessingSettings | null>(null);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [statusScreenSettings, setStatusScreenSettings] = useState<StatusScreenSettings | null>(null);
  const [statusScreenSnapshot, setStatusScreenSnapshot] = useState<StatusScreenSnapshot | null>(null);
  const [buildInfo, setBuildInfo] = useState<BuildInfo | null>(null);
  const [modelSettingsForm, setModelSettingsForm] = useState<ModelProviderFormState>(() => modelSettingsToForm(null));
  const [toolPolicyForm, setToolPolicyForm] = useState<ToolPolicyFormState>(() => defaultToolPolicyForm());
  const [dockerSettingsForm, setDockerSettingsForm] = useState<DockerSettingsFormState>(() => dockerSettingsToForm(null));
  const [vmSettingsForm, setVmSettingsForm] = useState<VmSettingsFormState>(() => vmSettingsToForm(null));
  const [settingsNetwork, setSettingsNetwork] = useState<NetworkSummary | null>(null);
  const [settingsBluetooth, setSettingsBluetooth] = useState<BluetoothStatus | null>(null);
  const statusSnapshotRevisionRef = useRef(0);

  useEffect(() => {
    let active = true;
    readModelProviders()
      .then((settings) => {
        if (!active) return;
        setModelSettings(settings);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setInitialModelSettingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [readModelProviders]);

  const loadSettingsResource = useCallback((resource: SettingsResourceKey) => {
    switch (resource) {
      case "providers":
        void settingsResources.load(resource, readModelProviders, (settings) => {
          setModelSettings(settings);
          setModelSettingsForm(modelSettingsToForm(settings));
        });
        break;
      case "policy":
        void settingsResources.load(resource, getAgentCapabilityPolicySettings, setToolPolicyForm);
        break;
      case "docker":
        void settingsResources.load(resource, getDockerSettings, (settings) => {
          setDockerSettings(settings);
          setDockerSettingsForm(dockerSettingsToForm(settings));
        });
        break;
      case "vm":
        void settingsResources.load(resource, getVmSettings, (settings) => {
          setVmSettings(settings);
          setVmSettingsForm(vmSettingsToForm(settings));
        });
        break;
      case "downloads":
        void settingsResources.load(resource, getDownloadSettings, setDownloadSettings);
        break;
      case "indexerSettings":
        void settingsResources.load(resource, getIndexerSettings, setIndexerSettings);
        break;
      case "indexerStatus":
        void settingsResources.load(resource, getIndexerOverview, setIndexerStatus);
        break;
      case "photoLibrary":
        void settingsResources.load(resource, getPhotoLibrarySettings, setPhotoSettings);
        break;
      case "photoProcessing":
        void settingsResources.load(resource, getPhotoProcessingSettings, setPhotoProcessingSettings);
        break;
      case "photoStatus":
        void settingsResources.load(resource, getPhotoStatus, (snapshot) => setPhotoStatus(snapshot.status));
        break;
      case "systemInfo":
        void settingsResources.load(resource, getSystemInfo, setSystemInfo);
        break;
      case "statusScreenSettings":
        void settingsResources.load(resource, getStatusScreenSettings, setStatusScreenSettings);
        break;
      case "statusScreenSnapshot":
        void settingsResources.load(resource, getStatusScreenSnapshot, setStatusScreenSnapshot);
        break;
      case "buildInfo":
        void settingsResources.load(resource, getBuildInfo, setBuildInfo);
        break;
      case "network":
        void settingsResources.load(resource, getSystemNetwork, setSettingsNetwork);
        break;
      case "bluetooth":
        void settingsResources.load(resource, getSystemBluetooth, setSettingsBluetooth);
        break;
    }
  }, [readModelProviders, settingsResources]);

  useEffect(() => {
    if (!settingsOpen) return;
    for (const resource of settingsSectionResources(visibleSettingsSection)) loadSettingsResource(resource);
  }, [loadSettingsResource, resourceStates, settingsOpen, visibleSettingsSection]);

  useEffect(() => {
    const revision = ++statusSnapshotRevisionRef.current;
    if (!settingsOpen || visibleSettingsSection !== "status-screen") return;
    const round = settingsResources.getRound();
    const refresh = () => {
      void getStatusScreenSnapshot().then((snapshot) => {
        if (revision === statusSnapshotRevisionRef.current && settingsResources.isCurrent(round)) setStatusScreenSnapshot(snapshot);
      }).catch(() => undefined);
    };
    const interval = window.setInterval(refresh, 5_000);
    return () => {
      window.clearInterval(interval);
      if (statusSnapshotRevisionRef.current === revision) statusSnapshotRevisionRef.current += 1;
    };
  }, [settingsOpen, visibleSettingsSection]);

  useEffect(() => () => settingsResources.close(), [settingsResources]);

  return {
    settingsResources,
    beginSettings: settingsResources.begin.bind(settingsResources),
    closeSettingsResources: settingsResources.close.bind(settingsResources),
    resourceStates,
    settingsRound,
    readModelProviders,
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
    setIndexerStatus,
    photoSettings,
    setPhotoSettings,
    photoStatus,
    setPhotoStatus,
    photoProcessingSettings,
    setPhotoProcessingSettings,
    systemInfo,
    setSystemInfo,
    statusScreenSettings,
    setStatusScreenSettings,
    statusScreenSnapshot,
    setStatusScreenSnapshot,
    buildInfo,
    setBuildInfo,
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
  };
}
