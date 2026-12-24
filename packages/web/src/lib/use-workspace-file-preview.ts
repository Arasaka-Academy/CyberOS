/**
 * [INPUT]: 当前存储池、选中文件与预览大小限制。
 * [OUTPUT]: 文件元数据、文本预览及加载状态。
 * [POS]: 工作区文件预览领域边界，负责取消过期请求并保留预览契约。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useEffect, useState } from "react";
import {
  getFileMeta,
  getTextPreview,
  type FileMeta,
  type TextPreview
} from "../api.js";
import { isPreviewOverFileSizeLimit } from "./preview-settings.js";
import { toErrorMessage } from "./format.js";

export interface WorkspaceFilePreviewState {
  previewMeta: FileMeta | null;
  textPreview: TextPreview | null;
  previewLoading: boolean;
  previewError: string | null;
  setPreviewMeta: (meta: FileMeta | null) => void;
  setTextPreview: (preview: TextPreview | null) => void;
  setPreviewError: (message: string | null) => void;
}

interface UseWorkspaceFilePreviewOptions {
  storagePoolId: string;
  selectedFilePath: string | null;
  previewFileSizeLimitBytes: number;
}

export function useWorkspaceFilePreview({
  storagePoolId,
  selectedFilePath,
  previewFileSizeLimitBytes
}: UseWorkspaceFilePreviewOptions): WorkspaceFilePreviewState {
  const [previewMeta, setPreviewMeta] = useState<FileMeta | null>(null);
  const [textPreview, setTextPreview] = useState<TextPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!storagePoolId || !selectedFilePath) {
      setPreviewMeta(null);
      setTextPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    let active = true;
    const filePath = selectedFilePath;
    async function loadPreview() {
      setPreviewLoading(true);
      setPreviewError(null);
      setTextPreview(null);
      const meta = await getFileMeta(storagePoolId, filePath);
      const withinPreviewLimit = !isPreviewOverFileSizeLimit(meta, previewFileSizeLimitBytes);
      const nextTextPreview =
        meta.previewKind === "text" && withinPreviewLimit
          ? await getTextPreview(storagePoolId, filePath)
          : null;
      if (!active) return;
      setPreviewMeta(meta);
      setTextPreview(nextTextPreview);
      setPreviewLoading(false);
    }

    loadPreview().catch((error: unknown) => {
      if (!active) return;
      setPreviewError(toErrorMessage(error));
      setPreviewLoading(false);
    });

    return () => {
      active = false;
    };
  }, [previewFileSizeLimitBytes, selectedFilePath, storagePoolId]);

  return {
    previewMeta,
    textPreview,
    previewLoading,
    previewError,
    setPreviewMeta,
    setTextPreview,
    setPreviewError
  };
}
