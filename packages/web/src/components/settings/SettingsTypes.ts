/**
 * [INPUT]: 设置运行时、动作、浏览器偏好与应用提供的跨页回调。
 * [OUTPUT]: 设置外壳与页面注册表的组合接口。
 * [POS]: 页面使用自己的 Props，只有注册表负责从运行时选择输入。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { StoragePool, SystemPowerAction } from "../../api.js";
import type { SettingsSectionId } from "../../config/settings.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import type { useAppPreferences } from "../../lib/use-app-preferences.js";
import type { useSettingsActions } from "../../lib/use-settings-actions.js";
import type { useSettingsRuntime } from "../../lib/use-settings-runtime.js";
import type { SettingsResourceKey, SettingsResourceSnapshot } from "../../lib/settings-resources.js";

type SettingsPageData = Pick<ReturnType<typeof useSettingsRuntime>,
  | "systemInfo" | "buildInfo" | "settingsNetwork" | "settingsBluetooth"
  | "modelSettings" | "modelSettingsForm" | "setModelSettingsForm" | "toolPolicyForm" | "setToolPolicyForm"
  | "dockerSettingsForm" | "setDockerSettingsForm" | "vmSettingsForm" | "setVmSettingsForm"
  | "statusScreenSettings" | "setStatusScreenSettings" | "statusScreenSnapshot"
  | "downloadSettings" | "indexerSettings" | "indexerStatus" | "photoSettings" | "photoStatus" | "photoProcessingSettings"
>;

export interface SettingsPageContext {
  data: SettingsPageData;
  actions: ReturnType<typeof useSettingsActions>;
  preferences: ReturnType<typeof useAppPreferences>;
  resourceStates: SettingsResourceSnapshot;
  onResourceRetry: (resource: SettingsResourceKey) => void;
  activeSessionId: string;
  storagePools: StoragePool[];
  locale: SupportedLocale;
  compact: boolean;
  saving: boolean;
  onClose: () => void;
  onOpenVoiceSession: (sessionId: string) => void;
  onRequestSystemPower: (action: SystemPowerAction) => Promise<boolean>;
  onRequestCreateFolder: (input: { storagePoolId: string; parentPath: string; name: string }) => Promise<void>;
  onSectionChange: (section: SettingsSectionId) => void;
}

export interface SettingsModalProps extends Omit<SettingsPageContext, "compact"> {
  activeSection: SettingsSectionId;
  onSectionVisible: (section: SettingsSectionId | null) => void;
  saveError: string | null;
}
