/**
 * [INPUT]: 当前面板、存储池、上传与错误回调。
 * [OUTPUT]: 常驻上传输入、拖放事件及文件下载。
 * [POS]: 保持目录选择能力与跨面板的下载状态。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { createFileExport, getFileDownloadUrl, type FileEntry } from "../../api.js";
import { fileDownloadMode } from "../../lib/file-selection.js";
import { collectUploadSourcesFromDataTransfer, collectUploadSourcesFromFileList } from "../../lib/uploads.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

type TransferProps = Pick<WorkspacePaneProps,
  "activePanel" | "active" | "selectedStoragePoolId" | "onUploadSources" | "onNotifyError"
>;

export function useFileTransfers({
  activePanel, active, selectedStoragePoolId, onUploadSources, onNotifyError
}: TransferProps, hasStoragePool: boolean) {
  const { t } = useTranslation();
  const [downloadKey, setDownloadKey] = useState<string | null>(null);
  const [isDropActive, setIsDropActive] = useState(false);
  const fileUploadInputRef = useRef<HTMLInputElement | null>(null);
  const folderUploadInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    const input = folderUploadInputRef.current;
    if (!input) {
      return;
    }

    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
  }, []);

  useEffect(() => {
    dragDepthRef.current = 0;
    setIsDropActive(false);
  }, [activePanel, active, selectedStoragePoolId]);

  async function downloadEntries(entries: FileEntry[]) {
    if (!entries.length || downloadKey) return;
    const key = entries.map((entry) => entry.path).join("\0");
    if (fileDownloadMode(entries) === "direct") {
      const entry = entries[0]!;
      triggerBrowserDownload(getFileDownloadUrl(selectedStoragePoolId, entry.path), entry.name);
      return;
    }

    setDownloadKey(key);
    try {
      const result = await createFileExport({
        storagePoolId: selectedStoragePoolId,
        sourcePaths: entries.map((entry) => entry.path)
      });
      triggerBrowserDownload(result.url, result.fileName);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      onNotifyError(`${t("workspace.batch.downloadFailed")} ${detail}`);
    } finally {
      setDownloadKey(null);
    }
  }

  function triggerFileUpload() {
    fileUploadInputRef.current?.click();
  }

  function triggerFolderUpload() {
    folderUploadInputRef.current?.click();
  }

  function handleUploadChange(event: ChangeEvent<HTMLInputElement>) {
    const sources = event.currentTarget.files ? collectUploadSourcesFromFileList(event.currentTarget.files) : [];
    event.currentTarget.value = "";
    if (sources.length) {
      void onUploadSources(sources);
    }
  }

  function isFileDrag(event: DragEvent<HTMLElement>) {
    return Array.from(event.dataTransfer.types).includes("Files");
  }

  function canDrop(event: DragEvent<HTMLElement>) {
    return activePanel === "files" && hasStoragePool && isFileDrag(event);
  }

  function handleGridDragEnter(event: DragEvent<HTMLDivElement>) {
    if (!canDrop(event)) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDropActive(true);
  }

  function handleGridDragOver(event: DragEvent<HTMLDivElement>) {
    if (!canDrop(event)) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDropActive(true);
  }

  function handleGridDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!isDropActive || !isFileDrag(event)) {
      return;
    }

    if (dragDepthRef.current > 0) {
      dragDepthRef.current -= 1;
    }
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setIsDropActive(false);
    }
  }

  function handleGridDrop(event: DragEvent<HTMLDivElement>) {
    if (!canDrop(event)) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDropActive(false);
    void (async () => {
      const sources = await collectUploadSourcesFromDataTransfer(event.dataTransfer);
      if (sources.length) {
        await onUploadSources(sources);
      }
    })();
  }

  const inputProps = {
    className: "workspace-upload-input",
    type: "file",
    multiple: true,
    tabIndex: -1,
    "aria-hidden": true,
    onChange: handleUploadChange
  };
  const inputs = (
    <>
      <input ref={fileUploadInputRef} {...inputProps} />
      <input ref={folderUploadInputRef} {...inputProps} />
    </>
  );

  return {
    inputs, triggerFileUpload, triggerFolderUpload, isDropActive, downloadKey, downloadEntries,
    gridEvents: {
      onDragEnter: handleGridDragEnter,
      onDragOver: handleGridDragOver,
      onDragLeave: handleGridDragLeave,
      onDrop: handleGridDrop
    }
  };
}

function triggerBrowserDownload(url: string, fileName: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}
