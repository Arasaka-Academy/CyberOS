/**
 * [INPUT]: 设置运行时状态、注册表声明的保存资源、设置 API 命令和通知回调。
 * [OUTPUT]: 设置保存、变更、同一轮内稳定的通知与网络回调、重建索引动作。
 * [POS]: 设置领域副作用边界，保持设置页面只负责展示和表单交互。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, type FormEvent } from "react";
import {
  getSystemNetwork,
  saveAgentCapabilityPolicySettings,
  saveDockerSettings,
  saveModelProviderSettings,
  savePhotoLibrarySettings,
  saveStatusScreenSettings,
  saveVmSettings,
  requestReindex,
  updateDownloadSettings,
  updateIndexerSettings,
  updatePhotoProcessingSettings,
  type BluetoothStatus,
  type DownloadSettings,
  type IndexerSettings,
  type PhotoLibrarySettings,
  type PhotoProcessingSettings,
  type WifiStatus
} from "../api.js";
import {
  dockerSettingsToForm,
  modelSettingsToForm,
  vmSettingsToForm,
  type SettingsSectionId
} from "../config/settings.js";
import { settingsSection } from "../config/settings-registry.js";
import { toErrorMessage } from "./format.js";
import type { useSettingsRuntime } from "./use-settings-runtime.js";

type SettingsRuntime = ReturnType<typeof useSettingsRuntime>;

export interface UseSettingsActionsOptions {
  settings: SettingsRuntime;
  activeSettingsSection: SettingsSectionId;
  settingsSaveRequest: { current: symbol | null };
  setSettingsSaving: (saving: boolean) => void;
  setSettingsSaveError: (error: { section: SettingsSectionId; message: string } | null) => void;
  setError: (message: string | null) => void;
  setSuccessNotice: (message: string | null) => void;
  refreshWorkQueues: () => Promise<void>;
  translate: (key: string) => string;
}

export function useSettingsActions({
  settings,
  activeSettingsSection,
  settingsSaveRequest,
  setSettingsSaving,
  setSettingsSaveError,
  setError,
  setSuccessNotice,
  refreshWorkQueues,
  translate
}: UseSettingsActionsOptions) {
  const saveSettings = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const section = activeSettingsSection;
    const resource = settingsSection(section).save;
    if (settingsSaveRequest.current || !resource || settings.resourceStates[resource].status !== "ready") return;
    const round = settings.settingsResources.getRound();
    const request = Symbol(section);
    settingsSaveRequest.current = request;
    setSettingsSaving(true);
    setSettingsSaveError(null);
    try {
      switch (resource) {
        case "statusScreenSettings": {
          if (!settings.statusScreenSettings) return;
          const { updatedAt: _updatedAt, ...statusScreenPayload } = settings.statusScreenSettings;
          const nextSettings = await saveStatusScreenSettings(statusScreenPayload);
          if (!settings.settingsResources.isCurrent(round)) return;
          settings.setStatusScreenSettings(nextSettings);
          break;
        }
        case "providers": {
          const nextSettings = await saveModelProviderSettings({
            providerName: settings.modelSettingsForm.providerName,
            baseUrl: settings.modelSettingsForm.baseUrl || null,
            model: settings.modelSettingsForm.model,
            ...(settings.modelSettingsForm.apiKey ? { apiKey: settings.modelSettingsForm.apiKey } : {}),
            clearApiKey: settings.modelSettingsForm.clearApiKey
          });
          if (!settings.settingsResources.isCurrent(round)) return;
          settings.setModelSettings(nextSettings);
          settings.setModelSettingsForm(modelSettingsToForm(nextSettings));
          break;
        }
        case "policy": {
          const nextSettings = await saveAgentCapabilityPolicySettings({
            policies: settings.toolPolicyForm.policies,
            fullAccess: settings.toolPolicyForm.fullAccess
          });
          if (!settings.settingsResources.isCurrent(round)) return;
          settings.setToolPolicyForm(nextSettings);
          break;
        }
        case "docker": {
          const nextSettings = await saveDockerSettings({ enabled: settings.dockerSettingsForm.enabled });
          if (!settings.settingsResources.isCurrent(round)) return;
          settings.setDockerSettingsForm(dockerSettingsToForm(nextSettings));
          break;
        }
        case "vm": {
          const nextSettings = await saveVmSettings({ enabled: settings.vmSettingsForm.enabled });
          if (!settings.settingsResources.isCurrent(round)) return;
          settings.setVmSettingsForm(vmSettingsToForm(nextSettings));
          break;
        }
        default:
          return resource satisfies never;
      }
      settings.settingsResources.invalidate("systemInfo");
    } catch (error: unknown) {
      if (settings.settingsResources.isCurrent(round)) setSettingsSaveError({ section, message: toErrorMessage(error) });
    } finally {
      if (settingsSaveRequest.current === request) {
        settingsSaveRequest.current = null;
        setSettingsSaving(false);
      }
    }
  }, [activeSettingsSection, setSettingsSaveError, setSettingsSaving, settings, settingsSaveRequest]);

  const changeDownloadSettings = useCallback(async (patch: Partial<Omit<DownloadSettings, "updatedAt">>) => {
    const round = settings.settingsResources.getRound();
    setError(null);
    try {
      const nextSettings = await updateDownloadSettings(patch);
      if (settings.settingsResources.isCurrent(round)) settings.setDownloadSettings(nextSettings);
    } catch (error: unknown) {
      if (settings.settingsResources.isCurrent(round)) setError(toErrorMessage(error));
      throw error;
    }
  }, [setError, settings]);

  // These callbacks are effect dependencies in settings pages. Keep them stable within a settings round.
  const { settingsResources, settingsRound, setSettingsNetwork, setSettingsBluetooth } = settings;
  const handleCurrentSettingsWifiStatus = useCallback((wifi: WifiStatus) => {
    if (!settingsResources.isCurrent(settingsRound)) return;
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
  }, [settingsResources, settingsRound, setSettingsNetwork]);

  const handleCurrentSettingsBluetoothStatus = useCallback((bluetooth: BluetoothStatus) => {
    if (settingsResources.isCurrent(settingsRound)) setSettingsBluetooth(bluetooth);
  }, [settingsResources, settingsRound, setSettingsBluetooth]);

  const notifySettingsSuccess = useCallback((message: string) => {
    if (settingsResources.isCurrent(settingsRound)) setSuccessNotice(message);
  }, [settingsResources, settingsRound, setSuccessNotice]);

  const notifySettingsError = useCallback((message: string) => {
    if (settingsResources.isCurrent(settingsRound)) setError(message);
  }, [settingsResources, settingsRound, setError]);

  const refreshSettingsNetwork = useCallback(async () => {
    if (!settingsResources.isCurrent(settingsRound)) return;
    const network = await getSystemNetwork();
    if (settingsResources.isCurrent(settingsRound)) setSettingsNetwork(network);
  }, [settingsResources, settingsRound, setSettingsNetwork]);

  const changeIndexerSettings = useCallback(async (patch: Partial<Omit<IndexerSettings, "updatedAt">>) => {
    const round = settings.settingsResources.getRound();
    setError(null);
    try {
      const nextSettings = await updateIndexerSettings(patch);
      if (settings.settingsResources.isCurrent(round)) settings.setIndexerSettings(nextSettings);
    } catch (error: unknown) {
      if (settings.settingsResources.isCurrent(round)) setError(toErrorMessage(error));
      throw error;
    }
  }, [setError, settings]);

  const reindexRoot = useCallback(async (storagePoolId: string) => {
    const round = settings.settingsResources.getRound();
    setError(null);
    try {
      await requestReindex({ storagePoolId, path: ".", recursive: true });
      if (settings.settingsResources.isCurrent(round)) {
        settings.settingsResources.invalidate("indexerStatus");
        setSuccessNotice(String(translate("settings.indexer.reindexQueued")));
      }
    } catch (error: unknown) {
      if (settings.settingsResources.isCurrent(round)) setError(toErrorMessage(error));
      throw error;
    }
  }, [setError, setSuccessNotice, settings, translate]);

  const changePhotoProcessingSettings = useCallback(async (patch: Partial<Omit<PhotoProcessingSettings, "updatedAt">>) => {
    const round = settings.settingsResources.getRound();
    setError(null);
    try {
      const nextSettings = await updatePhotoProcessingSettings(patch);
      if (settings.settingsResources.isCurrent(round)) settings.setPhotoProcessingSettings(nextSettings);
    } catch (error: unknown) {
      if (settings.settingsResources.isCurrent(round)) setError(toErrorMessage(error));
      throw error;
    }
  }, [setError, settings]);

  const changePhotoLibrarySettings = useCallback(async (input: { storagePoolId: string; path: string }): Promise<PhotoLibrarySettings> => {
    const round = settings.settingsResources.getRound();
    setError(null);
    try {
      const result = await savePhotoLibrarySettings(input);
      if (settings.settingsResources.isCurrent(round)) {
        settings.setPhotoSettings(result.settings);
        settings.settingsResources.invalidate("photoStatus");
      }
      void refreshWorkQueues();
      return result.settings;
    } catch (error: unknown) {
      if (settings.settingsResources.isCurrent(round)) setError(toErrorMessage(error));
      throw error;
    }
  }, [refreshWorkQueues, setError, settings]);

  return {
    saveSettings,
    changeDownloadSettings,
    changeIndexerSettings,
    reindexRoot,
    changePhotoLibrarySettings,
    changePhotoProcessingSettings,
    handleCurrentSettingsWifiStatus,
    handleCurrentSettingsBluetoothStatus,
    refreshSettingsNetwork,
    notifySettingsSuccess,
    notifySettingsError
  };
}
