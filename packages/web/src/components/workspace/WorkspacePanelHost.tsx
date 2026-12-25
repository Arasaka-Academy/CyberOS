/**
 * [INPUT]: 工作区面板、存储池、队列、设置入口及文件视图。
 * [OUTPUT]: 按需加载当前面板及五个独立管理模块，单独保留桌面终端实例。
 * [POS]: 面板分发和加载失败隔离，不管理文件交互。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { lazy, Suspense, type ReactNode } from "react";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";
import { WorkspacePanelBoundary } from "./WorkspacePanelBoundary.js";
import { WorkspacePanelLoading } from "./WorkspacePanelLoading.js";

const DockerManagementPanel = lazy(() => import("./DockerManagementPanel.js").then((module) => ({ default: module.DockerManagementPanel })));
const VmManagementPanel = lazy(() => import("./VmManagementPanel.js").then((module) => ({ default: module.VmManagementPanel })));
const SystemNetworkManagementPanel = lazy(() => import("./SystemNetworkManagementPanel.js").then((module) => ({ default: module.SystemNetworkManagementPanel })));
const SystemStorageManagementPanel = lazy(() => import("./SystemStorageManagementPanel.js").then((module) => ({ default: module.SystemStorageManagementPanel })));
const ShareManagementPanel = lazy(() => import("./ShareManagementPanel.js").then((module) => ({ default: module.ShareManagementPanel })));
const LocalTerminalPanel = lazy(() => import("./LocalTerminalPanel.js").then((module) => ({ default: module.LocalTerminalPanel })));
const HttpDownloaderPanel = lazy(() => import("./HttpDownloaderPanel.js").then((module) => ({ default: module.HttpDownloaderPanel })));
const VideoLibraryPanel = lazy(() => import("../video/VideoLibraryPanel.js").then((module) => ({ default: module.VideoLibraryPanel })));
const MusicLibraryPanel = lazy(() => import("../music/MusicLibraryPanel.js").then((module) => ({ default: module.MusicLibraryPanel })));
const PhotoLibraryPanel = lazy(() => import("./PhotoLibraryPanel.js").then((module) => ({ default: module.PhotoLibraryPanel })));
const MonitoringPanel = lazy(() => import("./MonitoringPanel.js").then((module) => ({ default: module.MonitoringPanel })));
const NvrPanel = lazy(() => import("../nvr/NvrPanel.js").then((module) => ({ default: module.NvrPanel })));

type PanelProps = Pick<WorkspacePaneProps,
  "activePanel" | "storagePools" | "storageSummaryLoading" | "selectedStoragePoolId" |
  "photoLibrarySettingsUpdatedAt" | "dockerOperations" | "vmOperations" | "locale" |
  "onSelectStoragePool" | "onOpenDownloadedDirectory" | "onRequestCreateFolderAt" |
  "onWorkQueuesChanged" | "onNotifyError" | "onNotifySuccess" | "onNotifyWarning" |
  "onOpenDeviceSettings" | "onOpenPhotoSettings"
>;

interface WorkspacePanelHostProps {
  panels: PanelProps;
  visible: boolean;
  keepTerminal: boolean;
  onSelect: WorkspacePaneProps["onPanelChange"];
  children: ReactNode;
}

export function WorkspacePanelHost({ panels, visible, keepTerminal, onSelect, children }: WorkspacePanelHostProps) {
  const { activePanel } = panels;
  const terminalActive = visible && activePanel === "terminal";
  return (
    <div className="workspace-stage" data-panel={activePanel}>
      <WorkspacePanelBoundary panel={activePanel}>
        <Suspense fallback={<WorkspacePanelLoading panel={activePanel} />}>
          {visible ? <ActivePanel panels={panels} onSelect={onSelect}>{children}</ActivePanel> : null}
        </Suspense>
      </WorkspacePanelBoundary>
      {keepTerminal ? (
        <WorkspacePanelBoundary panel="terminal" active={terminalActive}>
          <Suspense fallback={terminalActive ? <WorkspacePanelLoading panel="terminal" /> : null}>
            <LocalTerminalPanel active={terminalActive} />
          </Suspense>
        </WorkspacePanelBoundary>
      ) : null}
    </div>
  );
}

function ActivePanel({ panels, onSelect, children }: Pick<WorkspacePanelHostProps, "panels" | "onSelect" | "children">) {
  const {
    activePanel, storagePools, selectedStoragePoolId, locale, onRequestCreateFolderAt,
    onNotifyError, onNotifySuccess, onNotifyWarning, onOpenDeviceSettings, onWorkQueuesChanged
  } = panels;
  const notices = { onNotifyError, onNotifySuccess, onNotifyWarning };
  const management = { locale, onNotifyError, onNotifySuccess };
  const withQueue = { ...management, onWorkQueuesChanged };
  const createFolder = onRequestCreateFolderAt ? { onRequestCreateFolder: onRequestCreateFolderAt } : {};

  switch (activePanel) {
    case "files":
      return children;
    case "terminal":
      return null;
    case "downloads":
      return <HttpDownloaderPanel
        pools={storagePools}
        storagePoolsLoading={panels.storageSummaryLoading}
        selectedStoragePoolId={selectedStoragePoolId}
        locale={locale}
        onSelectStoragePool={panels.onSelectStoragePool}
        onOpenDirectory={panels.onOpenDownloadedDirectory}
        onOpenStorage={() => onSelect("storage")}
        {...createFolder}
        {...notices}
      />;
    case "photos":
      return <PhotoLibraryPanel
        pools={storagePools}
        locale={locale}
        onWorkQueuesChanged={onWorkQueuesChanged}
        onOpenSettings={panels.onOpenPhotoSettings}
        configurationUpdatedAt={panels.photoLibrarySettingsUpdatedAt}
        {...createFolder}
        {...notices}
      />;
    case "video":
      return <VideoLibraryPanel onManage={() => onOpenDeviceSettings("media")} />;
    case "music":
      return <MusicLibraryPanel onOpenSettings={() => onOpenDeviceSettings("media")} />;
    case "monitoring":
      return <MonitoringPanel locale={locale} visible />;
    case "nvr":
      return <NvrPanel />;
    case "docker":
      return <DockerManagementPanel
        {...withQueue}
        storagePools={storagePools}
        dockerOperations={panels.dockerOperations}
        onNotifyWarning={onNotifyWarning}
      />;
    case "virtualMachines":
      return <VmManagementPanel
        {...withQueue}
        storagePools={storagePools}
        selectedStoragePoolId={selectedStoragePoolId}
        vmOperations={panels.vmOperations}
      />;
    case "network":
      return <SystemNetworkManagementPanel {...management} onOpenWirelessSettings={() => onOpenDeviceSettings("wireless")} />;
    case "storage":
      return <SystemStorageManagementPanel {...withQueue} />;
    case "shares":
      return <ShareManagementPanel {...withQueue} storagePools={storagePools} />;
    default:
      return activePanel satisfies never;
  }
}
