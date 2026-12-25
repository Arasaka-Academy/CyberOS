/**
 * [INPUT]: 移动端导航上下文与设置弹层的打开状态。
 * [OUTPUT]: 设置资源运行时、弹层生命周期状态和路由同步动作。
 * [POS]: 应用壳层的设置交互边界；设置数据加载与保存实现仍由 settings runtime/actions 负责。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { SettingsSectionId } from "../config/settings.js";
import type { useMobileNavigation } from "../mobile/MobileNavigation.js";
import { useSettingsRuntime } from "./use-settings-runtime.js";

type MobileNavigation = NonNullable<ReturnType<typeof useMobileNavigation>>;

export function useSettingsOverlayRuntime(navigation: MobileNavigation) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsSaveRequest = useRef<symbol | null>(null);
  const [visibleSettingsSection, setVisibleSettingsSection] = useState<SettingsSectionId | null>(null);
  const [settingsSaveError, setSettingsSaveError] = useState<{ section: SettingsSectionId; message: string } | null>(null);
  const [activeSettingsSection, setActiveSettingsSection] = useState<SettingsSectionId>("model-providers");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const settingsRuntime = useSettingsRuntime(settingsOpen, visibleSettingsSection);

  const openSettings = useCallback((section: SettingsSectionId = "overview") => {
    if (!settingsOpen) {
      settingsRuntime.beginSettings();
      setVisibleSettingsSection(null);
      setSettingsSaveError(null);
      settingsSaveRequest.current = null;
      setSettingsSaving(false);
    }
    navigation.openApp("settings");
    setActiveSettingsSection(section);
    setSettingsOpen(true);
  }, [navigation, settingsOpen, settingsRuntime]);

  const closeSettings = useCallback(() => {
    settingsRuntime.closeSettingsResources();
    setVisibleSettingsSection(null);
    setSettingsOpen(false);
    if (navigation.compact) navigation.goBack();
  }, [navigation, settingsRuntime]);

  const hideSettings = useCallback(() => {
    settingsRuntime.closeSettingsResources();
    setSettingsOpen(false);
  }, [settingsRuntime]);

  useEffect(() => {
    if (!navigation.compact) return;
    if (navigation.route === "settings") {
      if (!settingsOpen) void openSettings();
    } else {
      settingsRuntime.closeSettingsResources();
      setSettingsOpen(false);
      setVisibleSettingsSection(null);
    }
  }, [navigation.compact, navigation.route]);

  return {
    settingsRuntime,
    settingsOpen,
    settingsSaveRequest,
    visibleSettingsSection,
    setVisibleSettingsSection,
    settingsSaveError,
    setSettingsSaveError,
    activeSettingsSection,
    setActiveSettingsSection,
    settingsSaving,
    setSettingsSaving,
    openSettings,
    closeSettings,
    hideSettings
  };
}
