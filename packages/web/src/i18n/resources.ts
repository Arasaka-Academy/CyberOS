/**
 * [INPUT]: 依赖 Web 的统一翻译键约定。
 * [OUTPUT]: 提供中文与英文界面文案。
 * [POS]: 组合各领域双语文案，保持既有键名和同步切换语言的行为。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { nvrEn, nvrZh } from "./nvr.js";
import { tvIdleEn, tvIdleZh } from "./tv-idle.js";
import { browserNotificationsEn, browserNotificationsZh } from "./browser-notifications.js";
import { voiceEn, voiceZh, mobileEn, mobileZh, commonEn, commonZh } from "./shell.js";
import { mediaEn, mediaZh } from "./media.js";
import { chatEn, chatZh } from "./chat.js";
import { filesEn, filesZh, fileActionsEn, fileActionsZh, editorEn, editorZh, previewEn, previewZh } from "./files.js";
import { downloadsEn, downloadsZh } from "./downloads.js";
import { monitoringEn, monitoringZh } from "./monitoring.js";
import { photosEn, photosZh } from "./photos.js";
import { terminalEn, terminalZh } from "./terminal.js";
import { managementEn, managementZh, sharesEn, sharesZh } from "./management.js";
import { dockerEn, dockerZh } from "./docker.js";
import { networkEn, networkZh } from "./network.js";
import { storageEn, storageZh } from "./storage.js";
import { virtualMachinesEn, virtualMachinesZh } from "./virtual-machines.js";
import { settingsEn, settingsZh } from "./settings.js";
import { mediaSettingsEn, mediaSettingsZh } from "./settings-media.js";
import { deviceSettingsEn, deviceSettingsZh } from "./settings-devices.js";
import { serviceSettingsEn, serviceSettingsZh } from "./settings-services.js";
import { agentSettingsEn, agentSettingsZh } from "./settings-agent.js";
import { systemSettingsEn, systemSettingsZh } from "./settings-system.js";

export const en = {
  browserNotifications: browserNotificationsEn,
  tvIdle: tvIdleEn,
  nvr: nvrEn,
  voice: voiceEn,
  mobile: mobileEn,
  ...mediaEn,
  ...commonEn,
  chat: chatEn,
  workspace: {
    ...filesEn,
    downloads: downloadsEn,
    ...fileActionsEn,
    monitoring: monitoringEn,
    photos: photosEn,
    terminal: terminalEn,
    management: {
      ...managementEn,
      docker: dockerEn,
      shares: sharesEn,
      network: networkEn,
      storage: storageEn,
      virtualMachines: virtualMachinesEn,
    }
  },
  editor: editorEn,
  settings: {
    ...settingsEn,
    ...mediaSettingsEn,
    ...deviceSettingsEn,
    ...serviceSettingsEn,
    ...agentSettingsEn,
    ...systemSettingsEn,
  },
  preview: previewEn,
} as const;

type LocaleResource<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : LocaleResource<T[K]>;
};

export const zhCN = {
  browserNotifications: browserNotificationsZh,
  tvIdle: tvIdleZh,
  nvr: nvrZh,
  voice: voiceZh,
  mobile: mobileZh,
  ...mediaZh,
  ...commonZh,
  chat: chatZh,
  workspace: {
    ...filesZh,
    downloads: downloadsZh,
    ...fileActionsZh,
    monitoring: monitoringZh,
    photos: photosZh,
    terminal: terminalZh,
    management: {
      ...managementZh,
      docker: dockerZh,
      shares: sharesZh,
      network: networkZh,
      storage: storageZh,
      virtualMachines: virtualMachinesZh,
    }
  },
  editor: editorZh,
  settings: {
    ...settingsZh,
    ...mediaSettingsZh,
    ...deviceSettingsZh,
    ...serviceSettingsZh,
    ...agentSettingsZh,
    ...systemSettingsZh,
  },
  preview: previewZh,
} satisfies LocaleResource<typeof en>;

export const resources = {
  en: {
    translation: en
  },
  "zh-CN": {
    translation: zhCN
  }
} as const;
