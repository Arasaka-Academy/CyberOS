/**
 * [INPUT]: 文件领域状态和工作区动作。
 * [OUTPUT]: 文件面板工具栏、导航、列表与预览。
 * [POS]: 由工作区按需渲染，交互状态由 useWorkspaceFiles 保留。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import { ChevronLeft, Download, Files, FolderInput, FolderPlus, FolderUp, LoaderCircle, RefreshCw, Trash2, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ActivityMenu } from "../activity/ActivityMenu.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "./PanelHeader.js";
import { WorkspaceFileControls } from "./WorkspaceFileControls.js";
import { WorkspaceFileList } from "./WorkspaceFileList.js";
import { WorkspaceFilePreview } from "./WorkspaceFilePreview.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";
import type { WorkspaceFiles } from "./useWorkspaceFiles.js";

export function WorkspaceFilesPanel({ workspace, files, onOpenStorage }: {
  workspace: WorkspacePaneProps;
  files: WorkspaceFiles;
  onOpenStorage: () => void;
}) {
  const { t } = useTranslation();
  const {
    currentPath, storagePools, onGoUp, onRefreshFiles, operations, fileBatches, operationsReady,
    uploadBatches, locale, onCancelUploadBatch, onCancelFileBatch, onRollback
  } = workspace;
  const { selectedStoragePool, hasStoragePool, selectedPaths, selectedEntries, actions, transfers } = files;
  const { openCreateFolderDialog, openBatchMoveDialog, openBatchDeleteDialog, operationSubmitting, submitExtract } = actions;
  const { triggerFileUpload, triggerFolderUpload, downloadKey, downloadEntries, isDropActive, gridEvents } = transfers;
  return (
    <>
      <PanelHeader
        className="files-header"
        icon={<Files aria-hidden="true" size={20} />}
        title={t("workspace.files")}
        subtitle={t("workspace.filesManagementDescription")}
        actions={<PanelHeaderActions label={t("workspace.management.actions.label")} className="files-header-actions">
          <PanelHeaderAction
            className="files-header-button"
            label={t("common.actions.up")}
            type="button"
            onClick={onGoUp}
            disabled={!selectedStoragePool || currentPath === selectedStoragePool.path}
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </PanelHeaderAction>
          <PanelHeaderAction
            className="files-header-button"
            label={t("common.actions.refresh")}
            type="button"
            onClick={onRefreshFiles}
            disabled={!hasStoragePool}
          >
            <RefreshCw aria-hidden="true" size={18} />
          </PanelHeaderAction>
          <PanelHeaderAction
            className="files-header-button"
            label={t("workspace.actions.newFolder")}
            tooltip={t("workspace.actions.newFolder")}
            type="button"
            onClick={openCreateFolderDialog}
            disabled={!hasStoragePool}
          >
            <FolderPlus aria-hidden="true" size={18} />
          </PanelHeaderAction>
          <PanelHeaderAction
            className="files-header-button"
            label={t("workspace.uploadFiles")}
            mobilePrimary
            type="button"
            onClick={triggerFileUpload}
            disabled={!hasStoragePool}
          >
            <Upload aria-hidden="true" size={18} />
          </PanelHeaderAction>
          <PanelHeaderAction
            className="files-header-button"
            label={t("workspace.uploadFolder")}
            type="button"
            onClick={triggerFolderUpload}
            disabled={!hasStoragePool}
          >
            <FolderUp aria-hidden="true" size={18} />
          </PanelHeaderAction>
          <ActivityMenu
            operations={operations}
            fileBatches={fileBatches}
            operationsReady={operationsReady}
            uploadBatches={uploadBatches}
            locale={locale}
            onCancelUploadBatch={onCancelUploadBatch}
            onCancelFileBatch={onCancelFileBatch}
            onRollback={onRollback}
          />
        </PanelHeaderActions>}
      />

      <div
        className={`files-navigation-bar${storagePools.length > 0 ? " has-storage-pool-switcher" : ""}${selectedPaths.size > 0 ? " has-batch-selection" : ""}`}
      >
        <WorkspaceFileControls controls={workspace} hasStoragePool={hasStoragePool} />
        {selectedPaths.size > 0 ? (
          <div className="file-batch-toolbar" role="toolbar" aria-label={t("workspace.batch.actions")}>
            <span className="file-batch-count" role="status" aria-live="polite">
              {t("workspace.batch.selected", { count: selectedPaths.size })}
            </span>
            <UiButton iconOnly variant="ghost"
              type="button"
              className="file-batch-action"
              onClick={() => void downloadEntries(selectedEntries)}
              disabled={Boolean(downloadKey)}
              aria-busy={Boolean(downloadKey) || undefined}
              data-tooltip={downloadKey ? t("workspace.batch.preparingDownload") : t("workspace.batch.download")}
              aria-label={downloadKey ? t("workspace.batch.preparingDownload") : t("workspace.batch.download")}
            >
              {downloadKey ? <LoaderCircle className="spin" aria-hidden="true" size={16} /> : <Download aria-hidden="true" size={16} />}
            </UiButton>
            <UiButton iconOnly variant="ghost"
              type="button"
              className="file-batch-action"
              onClick={openBatchMoveDialog}
              disabled={operationSubmitting}
              data-tooltip={t("workspace.batch.move")}
              aria-label={t("workspace.batch.move")}
            >
              <FolderInput aria-hidden="true" size={16} />
            </UiButton>
            <UiButton iconOnly variant="danger"
              type="button"
              className="file-batch-action is-danger"
              onClick={openBatchDeleteDialog}
              disabled={operationSubmitting}
              data-tooltip={t("workspace.batch.delete")}
              aria-label={t("workspace.batch.delete")}
            >
              <Trash2 aria-hidden="true" size={16} />
            </UiButton>
          </div>
        ) : null}
      </div>
      <div className={`workspace-grid${isDropActive ? " is-drop-active" : ""}`} {...gridEvents}>
        {isDropActive ? (
          <div className="workspace-drop-overlay" role="presentation" aria-hidden="true">
            <div className="workspace-drop-panel">
              <FolderUp aria-hidden="true" size={22} />
              <strong>{t("workspace.uploadDropTitle")}</strong>
              <p>{t("workspace.uploadDropBody")}</p>
            </div>
          </div>
        ) : null}
        <WorkspaceFileList listing={workspace} files={files} onOpenStorage={onOpenStorage} />
      </div>
      <WorkspaceFilePreview preview={workspace} operationSubmitting={operationSubmitting} submitExtract={submitExtract} />
    </>
  );
}
