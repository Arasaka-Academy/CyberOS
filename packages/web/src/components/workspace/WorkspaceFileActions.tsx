/**
 * [INPUT]: 文件条目、行菜单状态和文件操作回调。
 * [OUTPUT]: 桌面行按钮与窄屏操作菜单。
 * [POS]: 复用文件操作定义，保留各入口的焦点与键盘行为。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import type { TFunction } from "i18next";
import { Copy, Download, Ellipsis, FolderInput, LoaderCircle, MessageSquarePlus, PencilLine, Trash2 } from "lucide-react";
import type { KeyboardEvent, MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import type { FileEntry } from "../../api.js";
import type { WorkspaceFiles } from "./useWorkspaceFiles.js";

interface ActionProps {
  files: Pick<WorkspaceFiles, "actions" | "transfers" | "openRowActionMenu" | "closeRowActionMenu" | "rowActionMenu" | "rowActionMenuRef">;
  onInsertWorkspacePath: (path: string) => void;
}

type RowProps = ActionProps & { entry: FileEntry; t: TFunction };

function EntryActions({ files, entry, onInsertWorkspacePath, t, menu }: RowProps & { menu?: boolean }) {
  const { openTransferDialog, openRenameDialog, openDeleteDialog } = files.actions;
  type Click = MouseEvent<HTMLButtonElement>;
  const actions = [
    { id: "sendPathToAgent", Icon: MessageSquarePlus, run: (event: Click) => {
      event.stopPropagation();
      onInsertWorkspacePath(entry.path);
    } },
    { id: "move", Icon: FolderInput, run: (event: Click) => openTransferDialog(event, entry, "move") },
    { id: "copy", Icon: Copy, run: (event: Click) => openTransferDialog(event, entry, "copy") },
    { id: "rename", Icon: PencilLine, run: (event: Click) => openRenameDialog(event, entry) },
    { id: "delete", Icon: Trash2, run: (event: Click) => openDeleteDialog(event, entry) }
  ] as const;
  return actions.map(({ id, Icon, run }) => {
    const send = id === "sendPathToAgent";
    const danger = id === "delete";
    const variant = danger ? "danger" : "ghost";
    const label = t(`workspace.actions.${id}`);
    if (menu) {
      return (
        <UiButton key={id} type="button" role="menuitem" variant={variant} className={danger ? "is-danger" : undefined}
          onClick={(event) => {
            run(event);
            files.closeRowActionMenu(send);
          }}
        >
          <Icon aria-hidden="true" size={15} />
          <span>{label}</span>
        </UiButton>
      );
    }
    return (
      <UiButton key={id} iconOnly variant={variant} type="button"
        className={`file-action-button${send ? " file-action-button-send" : danger ? " is-danger" : ""}`}
        onClick={run}
        disabled={!entry.isSafe}
        data-tooltip={label}
        aria-label={t(`workspace.actions.${id}Entry`, { name: entry.name })}
      >
        <Icon aria-hidden="true" size={14} />
      </UiButton>
    );
  });
}

export function FileRowActions({ files, entry, onInsertWorkspacePath, t }: RowProps) {
  const { openRowActionMenu, rowActionMenu, transfers: { downloadKey, downloadEntries } } = files;
  return (
    <span className="file-row-actions" role="cell" aria-label={t("workspace.table.actions")}>
      <UiButton iconOnly variant="ghost"
        type="button"
        className="file-action-button file-action-button-download"
        onClick={(event) => {
          event.stopPropagation();
          void downloadEntries([entry]);
        }}
        disabled={!entry.isSafe || Boolean(downloadKey)}
        aria-busy={downloadKey === entry.path || undefined}
        data-tooltip={downloadKey === entry.path
          ? t("workspace.batch.preparingDownload")
          : entry.kind === "directory"
            ? t("workspace.actions.downloadFolder")
            : t("workspace.downloadFile")}
        aria-label={downloadKey === entry.path
          ? t("workspace.batch.preparingDownload")
          : t("workspace.actions.downloadEntry", { name: entry.name })}
      >
        {downloadKey === entry.path
          ? <LoaderCircle className="spin" aria-hidden="true" size={14} />
          : <Download aria-hidden="true" size={14} />}
      </UiButton>
      <span className="file-row-expanded-actions">
        <EntryActions t={t} files={files} entry={entry} onInsertWorkspacePath={onInsertWorkspacePath} />
      </span>
      <UiButton iconOnly variant="ghost"
        type="button"
        className="file-action-button file-action-button-more"
        onClick={(event) => openRowActionMenu(event, entry)}
        disabled={!entry.isSafe}
        data-tooltip={t("workspace.actions.more")}
        aria-label={t("workspace.actions.moreEntry", { name: entry.name })}
        aria-haspopup="menu"
        aria-expanded={rowActionMenu?.entry.path === entry.path}
      >
        <Ellipsis aria-hidden="true" size={15} />
      </UiButton>
    </span>
  );
}

export function FileRowActionMenu({ files, onInsertWorkspacePath }: ActionProps) {
  const { t } = useTranslation();
  const { rowActionMenu, rowActionMenuRef, closeRowActionMenu, transfers: { downloadKey, downloadEntries } } = files;
  if (!rowActionMenu) return null;
  return (
    <div
      ref={rowActionMenuRef}
      className="file-row-action-menu"
      role="menu"
      aria-label={t("workspace.actions.moreEntry", { name: rowActionMenu.entry.name })}
      style={{ top: rowActionMenu.top, right: rowActionMenu.right }}
      onKeyDown={handleRowActionMenuKeyDown}
    >
      <UiButton variant="ghost" type="button" role="menuitem" disabled={Boolean(downloadKey)}
        onClick={() => {
          void downloadEntries([rowActionMenu.entry]);
          closeRowActionMenu(true);
        }}
      >
        <Download size={15} aria-hidden="true" />
        <span>{t("workspace.downloadFile")}</span>
      </UiButton>
      <EntryActions t={t} menu files={files} entry={rowActionMenu.entry} onInsertWorkspacePath={onInsertWorkspacePath} />
    </div>
  );
}

function handleRowActionMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')];
  if (!items.length) return;
  event.preventDefault();
  const currentIndex = items.findIndex((item) => item === document.activeElement);
  if (event.key === "Home") {
    items[0]?.focus();
  } else if (event.key === "End") {
    items.at(-1)?.focus();
  } else {
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = currentIndex < 0
      ? direction > 0 ? 0 : items.length - 1
      : (currentIndex + direction + items.length) % items.length;
    items[nextIndex]?.focus();
  }
}
