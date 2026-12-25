/**
 * [INPUT]: 文件元数据、播放会话与操作回调。
 * [OUTPUT]: 文件预览对话框及编辑、解压、投屏入口。
 * [POS]: 仅在当前文件与播放会话匹配时显示播放控制。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import { ArchiveRestore, MonitorPlay, PencilLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { VodPlayerControls } from "../preview/VodPlayerControls.js";
import { FilePreviewDialog } from "./FilePreviewDialog.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

type PreviewProps = Pick<WorkspacePaneProps,
  "selectedFilePath" | "previewMeta" | "previewLoading" | "previewError" | "textPreview" |
  "blobUrl" | "videoUrl" | "selectedStoragePoolId" | "previewFileSizeLimitBytes" | "locale" |
  "vodPlayerBusy" | "vodPlayerStatus" | "onOpenWorkspacePath" | "onClosePreview" |
  "onPlayToVodPlayer" | "onOpenEditor" | "onVodPlayerCommand" | "onRetryVodPlayer"
>;

export function WorkspaceFilePreview({ preview, operationSubmitting, submitExtract }: {
  preview: PreviewProps;
  operationSubmitting: boolean;
  submitExtract: WorkspacePaneProps["onRequestExtract"];
}) {
  const { t } = useTranslation();
  const {
    selectedFilePath, previewMeta, previewLoading, previewError, textPreview,
    blobUrl, videoUrl, selectedStoragePoolId, previewFileSizeLimitBytes, locale,
    vodPlayerBusy, vodPlayerStatus, onOpenWorkspacePath, onClosePreview,
    onPlayToVodPlayer, onOpenEditor, onVodPlayerCommand, onRetryVodPlayer
  } = preview;
  if (!selectedFilePath) return null;
  const selectedFileName = selectedFilePath.split("/").pop() ?? "";
  const previewTitle = previewMeta?.name ?? selectedFileName;
  const isPreviewLoading = previewLoading || (!previewMeta && !previewError);
  const canEditPreview = previewMeta?.kind === "file" && previewMeta.previewKind === "text";
  const canExtractPreview = previewMeta?.kind === "file" && isArchiveFileName(previewMeta.name);
  const previewVodPlayerStatus = !isPreviewLoading && !previewError
    && previewMeta?.previewKind === "video"
    && vodPlayerStatus?.storagePoolId === selectedStoragePoolId
    && vodPlayerStatus?.relativePath === previewMeta.path
    ? vodPlayerStatus
    : null;

  return (
    <FilePreviewDialog
      title={previewTitle}
      meta={previewMeta}
      loading={isPreviewLoading}
      error={previewError}
      textPreview={textPreview}
      blobUrl={blobUrl}
      videoUrl={videoUrl}
      storagePoolId={selectedStoragePoolId}
      previewFileSizeLimitBytes={previewFileSizeLimitBytes}
      locale={locale}
      onOpenWorkspacePath={onOpenWorkspacePath}
      onClose={onClosePreview}
      actions={<>
        {previewMeta?.previewKind === "video" ? (
          <UiButton iconOnly variant="ghost"
            type="button"
            className="preview-tool-button"
            onClick={onPlayToVodPlayer}
            disabled={vodPlayerBusy}
            aria-busy={vodPlayerBusy || undefined}
            data-tooltip={t("preview.vodPlayer.play")}
            aria-label={t("preview.vodPlayer.play")}
          >
            <MonitorPlay aria-hidden="true" size={14} />
          </UiButton>
        ) : null}
        {canEditPreview && previewMeta ? (
          <UiButton iconOnly variant="ghost"
            type="button"
            className="preview-tool-button"
            onClick={() => onOpenEditor(previewMeta)}
            data-tooltip={t("editor.open")}
            aria-label={t("editor.open")}
          >
            <PencilLine aria-hidden="true" size={14} />
          </UiButton>
        ) : null}
        {canExtractPreview && previewMeta ? (
          <UiButton iconOnly variant="ghost"
            type="button"
            className="preview-tool-button"
            onClick={() => void submitExtract(previewMeta)}
            disabled={operationSubmitting}
            data-tooltip={t("workspace.actions.extract")}
            aria-label={t("workspace.actions.extractEntry", { name: previewMeta.name })}
          >
            <ArchiveRestore aria-hidden="true" size={14} />
          </UiButton>
        ) : null}
      </>}
      footer={previewVodPlayerStatus ? (
        <VodPlayerControls status={previewVodPlayerStatus} busy={vodPlayerBusy} onCommand={onVodPlayerCommand} onRetry={onRetryVodPlayer} />
      ) : null}
    />
  );
}

function isArchiveFileName(name: string): boolean {
  return /\.(?:zip|tar|gz|tgz|rar)$/iu.test(name);
}
