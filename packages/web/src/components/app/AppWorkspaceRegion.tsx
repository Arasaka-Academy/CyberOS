/**
 * [INPUT]: 工作区面板、文件浏览、预览、队列、上传及播放动作。
 * [OUTPUT]: 带移动端作用域的常驻 WorkspacePane。
 * [POS]: 应用视图组合层，按面板契约连接领域数据与跨区域回调。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { ComponentProps } from "react";
import type { VodPlayerActionsState } from "../../lib/use-vod-player-actions.js";
import type { WorkQueueRuntimeState } from "../../lib/use-work-queue-runtime.js";
import type { WorkspaceFileBrowserState } from "../../lib/use-workspace-file-browser.js";
import type { WorkspaceFileOperationsState } from "../../lib/use-workspace-file-operations.js";
import type { WorkspaceFilePreviewState } from "../../lib/use-workspace-file-preview.js";
import type { WorkspaceUploadsState } from "../../lib/use-workspace-uploads.js";
import { MobileAppScope } from "../../mobile/MobileNavigation.js";
import { WorkspacePane } from "../workspace/WorkspacePane.js";

type AppWorkspaceRegionProps = Pick<ComponentProps<typeof WorkspacePane>,
  "active" | "activePanel" | "onPanelChange" | "storagePools" | "storageSummaryLoading" |
  "photoLibrarySettingsUpdatedAt" | "blobUrl" | "videoUrl" | "vodPlayerStatus" |
  "previewFileSizeLimitBytes" | "locale" | "filesPanelActivationId" | "onInsertWorkspacePath" |
  "onOpenEditor" | "onWorkQueuesChanged" | "onNotifyError" | "onNotifySuccess" | "onNotifyWarning" |
  "onOpenDeviceSettings" | "onOpenPhotoSettings" | "onRollback"
> & {
  files: WorkspaceFileBrowserState;
  fileOperations: WorkspaceFileOperationsState;
  preview: WorkspaceFilePreviewState;
  uploads: WorkspaceUploadsState;
  queue: WorkQueueRuntimeState;
  vod: VodPlayerActionsState;
};

export function AppWorkspaceRegion({
  files, fileOperations, preview, uploads, queue, vod, ...pane
}: AppWorkspaceRegionProps) {
  return (
    <MobileAppScope.Provider value={pane.activePanel}>
      <WorkspacePane
        {...pane}
        selectedStoragePoolId={files.selectedStoragePoolId}
        currentPath={files.currentPath}
        breadcrumbs={files.breadcrumbs}
        entries={files.entries}
        fileListingLoading={pane.storageSummaryLoading || files.fileListingLoading}
        gitStatus={files.gitStatus}
        selectedFilePath={files.selectedFilePath}
        previewMeta={preview.previewMeta}
        previewLoading={preview.previewLoading}
        previewError={preview.previewError}
        textPreview={preview.textPreview}
        vodPlayerBusy={vod.vodPlayerBusy}
        searchQuery={files.searchQuery}
        searchOptions={files.searchOptions}
        searchResults={files.searchResults}
        searchNextCursor={files.searchNextCursor}
        operations={queue.operations}
        fileBatches={queue.fileBatches}
        uploadBatches={uploads.visibleUploadBatches}
        dockerOperations={queue.dockerOperations}
        vmOperations={queue.vmOperations}
        operationsReady={queue.operationsReady}
        onSelectStoragePool={files.selectStoragePool}
        onOpenDownloadedDirectory={files.openDownloadedDirectory}
        onGoUp={files.goUp}
        onRefreshFiles={() => void files.refreshFiles()}
        onSubmitSearch={(event) => void files.submitSearch(event)}
        onSearchQueryChange={files.setSearchQuery}
        onSearchOptionsChange={files.setSearchOptions}
        onApplySearchFilters={files.applySearchFilters}
        onLoadMoreSearchResults={files.loadMoreSearchResults}
        onGoToBreadcrumb={files.goToBreadcrumb}
        onGoToStoragePool={files.goToStoragePool}
        onOpenEntry={files.openEntry}
        onOpenWorkspacePath={(path) => void files.openWorkspacePath(path)}
        onPlayToVodPlayer={() => void vod.playSelectedOnVodPlayer()}
        onVodPlayerCommand={vod.issueVodPlayerCommand}
        onRetryVodPlayer={vod.retryVodPlayback}
        onRequestCreateFolder={fileOperations.requestFolderCreate}
        onRequestCreateFolderAt={fileOperations.requestFolderCreateAt}
        onRequestRename={fileOperations.requestFileRename}
        onRequestTrash={fileOperations.requestFileTrash}
        onRequestTransfer={fileOperations.requestFileTransfer}
        onRequestBatch={fileOperations.requestFileBatch}
        onRequestExtract={fileOperations.requestFileExtract}
        onUploadSources={uploads.onUploadSources}
        onCancelUploadBatch={uploads.onCancelUploadBatch}
        onCancelFileBatch={(batchId) => void fileOperations.cancelFileBatch(batchId)}
        onClosePreview={() => files.setSelectedFilePath(null)}
      />
    </MobileAppScope.Provider>
  );
}
