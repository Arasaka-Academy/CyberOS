/**
 * [INPUT]: 应用提供的工作区状态和回调。
 * [OUTPUT]: WorkspacePaneProps 与面板所需的类型子集。
 * [POS]: 只包含类型，避免面板反向导入工作区入口。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { FormEvent } from "react";
import type {
  DockerOperation, FileBatch, FileEntry, FileListing, FileMeta, FileOperation, IndexSearchResult,
  StoragePool, TextPreview, VmOperation, VodPlayerCommand, VodPlayerStatus
} from "../../api.js";
import type { WorkspacePanelId } from "../../config/workspace-panels.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import type { UploadBatchState, UploadSource } from "../../lib/uploads.js";
import type { WorkspaceSearchOptions } from "../../lib/workspace-search.js";

export interface WorkspacePaneProps {
  active: boolean;
  activePanel: WorkspacePanelId;
  onPanelChange: (panel: WorkspacePanelId) => void;
  selectedStoragePoolId: string;
  storagePools: StoragePool[];
  storageSummaryLoading: boolean;
  photoLibrarySettingsUpdatedAt: string | null;
  currentPath: string;
  breadcrumbs: string[];
  entries: FileEntry[];
  fileListingLoading: boolean;
  gitStatus: FileListing["git"];
  selectedFilePath: string | null;
  previewMeta: FileMeta | null;
  previewLoading: boolean;
  previewError: string | null;
  textPreview: TextPreview | null;
  blobUrl: string;
  videoUrl: string;
  vodPlayerStatus: VodPlayerStatus | null;
  vodPlayerBusy: boolean;
  previewFileSizeLimitBytes: number;
  searchQuery: string;
  searchOptions: WorkspaceSearchOptions;
  searchResults: IndexSearchResult[] | null;
  searchNextCursor: string | null;
  operations: FileOperation[];
  fileBatches: FileBatch[];
  uploadBatches: UploadBatchState[];
  dockerOperations: DockerOperation[];
  vmOperations: VmOperation[];
  operationsReady: boolean;
  locale: SupportedLocale;
  filesPanelActivationId: number;
  onSelectStoragePool: (poolId: string) => void;
  onOpenDownloadedDirectory: (storagePoolId: string, path: string) => void;
  onGoUp: () => void;
  onRefreshFiles: () => void;
  onSubmitSearch: (event: FormEvent<HTMLFormElement>) => void;
  onSearchQueryChange: (query: string) => void;
  onSearchOptionsChange: (options: WorkspaceSearchOptions) => void;
  onApplySearchFilters: (options?: WorkspaceSearchOptions) => void;
  onLoadMoreSearchResults: () => void;
  onGoToBreadcrumb: (index: number) => void;
  onGoToStoragePool: () => void;
  onOpenEntry: (entry: FileEntry) => void;
  onOpenWorkspacePath: (path: string) => void;
  onInsertWorkspacePath: (path: string) => void;
  onOpenEditor: (meta: FileMeta) => void;
  onPlayToVodPlayer: () => void;
  onVodPlayerCommand: (command: Exclude<VodPlayerCommand, { type: "play" }>) => void;
  onRetryVodPlayer: () => void;
  onRequestCreateFolder: (folderName: string) => Promise<void>;
  onRequestCreateFolderAt?: (input: {
    storagePoolId: string;
    parentPath: string;
    name: string;
  }) => Promise<void>;
  onRequestRename: (entry: FileEntry, targetName: string) => Promise<void>;
  onRequestTrash: (entry: FileEntry) => Promise<void>;
  onRequestTransfer: (entry: FileEntry, operation: "move" | "copy", targetPath: string) => Promise<void>;
  onRequestBatch: (entries: FileEntry[], operation: "move" | "trash", targetDirectory?: string) => Promise<void>;
  onRequestExtract: (meta: FileMeta) => Promise<void>;
  onUploadSources: (sources: UploadSource[]) => void | Promise<void>;
  onCancelUploadBatch: (batchId: string) => void;
  onCancelFileBatch: (jobId: string) => void;
  onWorkQueuesChanged: () => void | Promise<void>;
  onNotifyError: (message: string | null) => void;
  onNotifySuccess: (message: string | null) => void;
  onNotifyWarning: (message: string | null) => void;
  onOpenDeviceSettings: (section: "wireless" | "bluetooth" | "media") => void;
  onOpenPhotoSettings: () => void;
  onClosePreview: () => void;
  onRollback: (operation: FileOperation) => void;
}
