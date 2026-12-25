/**
 * [INPUT]: 导航、语音、通知、编辑器、设置和播放状态及回调。
 * [OUTPUT]: 按原顺序组合抽屉、弹窗、移动播放栏、Dock 与常驻浏览器播放器。
 * [POS]: 应用视图组合层，设置作用域只包裹设置页面，按组传入数据、命令和偏好。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps } from "react";
import type { useAppPreferences } from "../../lib/use-app-preferences.js";
import type { NotificationCenterState } from "../../lib/use-notification-center.js";
import type { useSettingsActions } from "../../lib/use-settings-actions.js";
import type { useSettingsOverlayRuntime } from "../../lib/use-settings-overlay-runtime.js";
import type { MobileRoute } from "../../mobile/navigation.js";
import { MobileDock } from "../../mobile/MobileHome.js";
import { MobileAppScope } from "../../mobile/MobileNavigation.js";
import { FileEditorModal } from "../editor/FileEditorModal.js";
import { MusicTakeoverDialog } from "../music/MusicProvider.js";
import { NotificationCenter } from "../notifications/NotificationCenter.js";
import { BrowserPlayer } from "../playback/BrowserPlayer.js";
import { PlaybackBar } from "../playback/PlaybackBar.js";
import { SettingsModal } from "../settings/SettingsModal.js";
import type { SettingsModalProps } from "../settings/SettingsTypes.js";
import { VoiceDrawer } from "../voice/VoiceDrawer.js";

interface AppOverlayRegionProps {
  compact: boolean;
  route: MobileRoute;
  dock: ComponentProps<typeof MobileDock>;
  voice: ComponentProps<typeof VoiceDrawer>;
  notifications: NotificationCenterState;
  notificationCenterOpen: boolean;
  onCloseNotifications: () => void;
  editor: Omit<ComponentProps<typeof FileEditorModal>, "locale"> | null;
  settings: ReturnType<typeof useSettingsOverlayRuntime>;
  actions: ReturnType<typeof useSettingsActions>;
  preferences: ReturnType<typeof useAppPreferences>;
  locale: SettingsModalProps["locale"];
  activeSessionId: string;
  storagePools: SettingsModalProps["storagePools"];
  onCloseSettings: () => void;
  onRequestCreateFolder: SettingsModalProps["onRequestCreateFolder"];
  onRequestSystemPower: SettingsModalProps["onRequestSystemPower"];
  takeover: ComponentProps<typeof MusicTakeoverDialog> | null;
  onOpenBluetoothSettings: () => void;
}

export function AppOverlayRegion({
  compact, route, dock, voice, notifications, notificationCenterOpen, onCloseNotifications,
  editor, settings, actions, preferences, locale, activeSessionId, storagePools, onCloseSettings,
  onRequestCreateFolder, onRequestSystemPower, takeover, onOpenBluetoothSettings
}: AppOverlayRegionProps) {
  const { settingsRuntime: runtime, activeSettingsSection, settingsSaveError } = settings;
  return (
    <>
      <VoiceDrawer {...voice} />
      <NotificationCenter
        open={notificationCenterOpen}
        loading={notifications.notificationsLoading}
        notifications={notifications.notifications}
        bluetoothTransfers={notifications.bluetoothTransfers}
        alertIncidents={notifications.alertIncidents}
        unreadCount={notifications.notificationUnreadCount}
        operationUnreadCount={notifications.operationUnreadCount}
        bluetoothUnreadCount={notifications.bluetoothUnreadCount}
        alertUnreadCount={notifications.alertUnreadCount}
        locale={locale}
        onClose={onCloseNotifications}
        onRead={(id) => void notifications.readNotification(id)}
        onReadAll={() => void notifications.readAllNotifications()}
        onReadBluetooth={(id) => void notifications.readBluetoothTransfer(id)}
        onReadAllBluetooth={() => void notifications.readAllBluetoothTransfers()}
        onReadAlert={(id) => void notifications.readAlertIncident(id)}
        onReadAllAlerts={() => void notifications.readAllAlertIncidents()}
        onAcknowledgeAlert={(id) => void notifications.acknowledgeAlertIncident(id)}
      />
      {editor ? <FileEditorModal {...editor} locale={locale} /> : null}
      <MobileAppScope.Provider value="settings">
        {settings.settingsOpen && (!compact || route === "settings") ? (
          <SettingsModal
            activeSection={activeSettingsSection}
            activeSessionId={activeSessionId}
            data={runtime}
            actions={actions}
            preferences={preferences}
            resourceStates={runtime.resourceStates}
            onSectionVisible={settings.setVisibleSettingsSection}
            onResourceRetry={(resource) => runtime.settingsResources.invalidate(resource)}
            saveError={settingsSaveError?.section === activeSettingsSection ? settingsSaveError.message : null}
            saving={settings.settingsSaving}
            storagePools={storagePools}
            locale={locale}
            onClose={onCloseSettings}
            onOpenVoiceSession={voice.onOpenSession}
            onRequestSystemPower={onRequestSystemPower}
            onRequestCreateFolder={onRequestCreateFolder}
            onSectionChange={settings.setActiveSettingsSection}
          />
        ) : null}
      </MobileAppScope.Provider>
      {takeover ? <MusicTakeoverDialog {...takeover} /> : null}
      {compact ? <PlaybackBar onOpenBluetoothSettings={onOpenBluetoothSettings} /> : null}
      {compact && route === "home" ? <MobileDock {...dock} /> : null}
      <BrowserPlayer />
    </>
  );
}
