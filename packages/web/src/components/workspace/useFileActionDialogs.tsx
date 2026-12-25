/**
 * [INPUT]: 当前文件上下文、选中条目、行菜单触发器及操作请求。
 * [OUTPUT]: 新建、重命名、删除、移动与复制弹窗，以及共用提交锁的解压动作。
 * [POS]: 按存储池隔离弹窗与请求完成状态，审批与实际请求仍由工作区操作回调负责。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader, Field, Input } from "@cyberos/ui";
import { FolderInput } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { FileEntry, FileMeta, StoragePool } from "../../api.js";
import { isInvalidFileMoveDestination } from "../../lib/file-selection.js";
import { joinNasPath } from "../../lib/uploads.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { StorageFilePickerDialog } from "./StorageFilePickerDialog.js";
import { useModalDialog } from "./useModalDialog.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

type FileActionProps = Pick<WorkspacePaneProps,
  "currentPath" | "selectedStoragePoolId" | "locale" | "onRequestCreateFolder" | "onRequestRename" |
  "onRequestTrash" | "onRequestBatch" | "onRequestTransfer" | "onRequestExtract" | "onNotifyError"
>;

interface FileActionContext {
  selectedStoragePool: StoragePool | undefined;
  selectedEntries: FileEntry[];
  clearBatchSelection: () => void;
  rowActionMenu: { entry: FileEntry } | null;
  rowActionTriggerRef: RefObject<HTMLButtonElement | null>;
}

type FormAction =
  | { kind: "create" }
  | { kind: "rename"; entry: FileEntry }
  | { kind: "transfer"; entry: FileEntry; operation: "move" | "copy" };

type FileAction =
  | FormAction
  | { kind: "delete"; entries: FileEntry[] }
  | { kind: "batchMove"; entries: FileEntry[] };

export function useFileActionDialogs(
  props: FileActionProps,
  { selectedStoragePool, selectedEntries, clearBatchSelection, rowActionMenu, rowActionTriggerRef }: FileActionContext
) {
  const { currentPath, selectedStoragePoolId } = props;
  const { t } = useTranslation();
  const [action, setAction] = useState<FileAction | null>(null);
  const [draft, setDraft] = useState("");
  const [operationSubmitting, setOperationSubmitting] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const poolRevision = useRef(0);
  const dialogRef = useModalDialog(closeActionDialog, operationSubmitting, action !== null && action.kind !== "batchMove");

  useEffect(() => {
    poolRevision.current += 1;
    setAction(null);
    setDraft("");
  }, [selectedStoragePool?.path, selectedStoragePoolId]);

  function openCreateFolderDialog(event: MouseEvent<HTMLButtonElement>) {
    triggerRef.current = event.currentTarget;
    setAction({ kind: "create" });
    setDraft("");
  }

  function rememberRowTrigger(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    triggerRef.current = rowActionMenu ? rowActionTriggerRef.current : event.currentTarget;
  }

  function openRenameDialog(event: MouseEvent<HTMLButtonElement>, entry: FileEntry) {
    rememberRowTrigger(event);
    setAction({ kind: "rename", entry });
    setDraft(entry.name);
  }

  function openDeleteDialog(event: MouseEvent<HTMLButtonElement>, entry: FileEntry) {
    rememberRowTrigger(event);
    setAction({ kind: "delete", entries: [entry] });
  }

  function openTransferDialog(event: MouseEvent<HTMLButtonElement>, entry: FileEntry, operation: "move" | "copy") {
    rememberRowTrigger(event);
    setAction({ kind: "transfer", entry, operation });
    setDraft(selectedStoragePool ? poolRelativePath(currentPath, selectedStoragePool.path) : ".");
  }

  function openBatchMoveDialog() {
    if (!selectedEntries.length || operationSubmitting) return;
    setAction({ kind: "batchMove", entries: selectedEntries });
  }

  function openBatchDeleteDialog(event: MouseEvent<HTMLButtonElement>) {
    if (!selectedEntries.length || operationSubmitting) return;
    triggerRef.current = event.currentTarget;
    setAction({ kind: "delete", entries: selectedEntries });
  }

  function closeActionDialog() {
    if (operationSubmitting) return;
    setAction(null);
    setDraft("");
    const trigger = triggerRef.current;
    window.requestAnimationFrame(() => {
      if (trigger?.isConnected) trigger.focus();
    });
  }

  async function submitOperation(request: () => Promise<void>) {
    if (operationSubmitting) return;
    setOperationSubmitting(true);
    try {
      await request();
    } catch (error) {
      props.onNotifyError(error instanceof Error ? error.message : String(error));
    } finally {
      setOperationSubmitting(false);
    }
  }

  function submitExtract(meta: FileMeta) {
    return submitOperation(() => props.onRequestExtract(meta));
  }

  function submitDialog(request: () => Promise<void>) {
    const revision = poolRevision.current;
    void submitOperation(async () => {
      await request();
      if (revision !== poolRevision.current) return;
      setAction(null);
      setDraft("");
      if (action?.kind === "delete" || action?.kind === "batchMove") clearBatchSelection();
    });
  }

  function describeForm(form: FormAction) {
    if (form.kind === "transfer") {
      const { entry, operation } = form;
      const target = transferDestination(draft, entry, selectedStoragePool);
      return {
        prefix: "file-transfer",
        title: entry.name,
        eyebrow: operation === "move" ? t("workspace.actions.move") : t("workspace.actions.copy"),
        fieldLabel: t("workspace.actions.destinationFolder"),
        hint: t("workspace.actions.transferHint"),
        submitLabel: operation === "move" ? t("workspace.actions.requestMove") : t("workspace.actions.requestCopy"),
        route: {
          source: selectedStoragePool ? poolRelativePath(entry.path, selectedStoragePool.path) : entry.path,
          target: target.path
        },
        invalid: target.invalid,
        request: () => props.onRequestTransfer(entry, operation, target.path)
      };
    }

    const name = draft.trim();
    const invalid = !name || name === "." || name === ".." || name.includes("/") || name.includes("\\");
    if (form.kind === "rename") {
      return {
        prefix: "file-rename",
        title: form.entry.name,
        eyebrow: t("workspace.actions.rename"),
        fieldLabel: t("workspace.actions.newName"),
        hint: t("workspace.actions.renameHint"),
        submitLabel: t("workspace.actions.requestRename"),
        invalid: invalid || name === form.entry.name,
        request: () => props.onRequestRename(form.entry, name)
      };
    }

    return {
      prefix: "file-create-folder",
      title: selectedStoragePool ? poolRelativePath(currentPath, selectedStoragePool.path) : t("common.root"),
      eyebrow: t("workspace.actions.newFolder"),
      fieldLabel: t("workspace.actions.folderName"),
      hint: t("workspace.actions.createFolderHint"),
      submitLabel: t("workspace.actions.requestCreateFolder"),
      invalid,
      request: () => props.onRequestCreateFolder(name)
    };
  }

  function renderDialog() {
    if (!action) return null;
    if (action.kind === "batchMove") {
      if (!selectedStoragePool) return null;
      const { entries } = action;
      return (
        <StorageFilePickerDialog
          pools={[selectedStoragePool]}
          initialPoolId={selectedStoragePool.id}
          locale={props.locale}
          mode="directory"
          directoryPurpose="fileMove"
          initialPath={currentPath}
          boundaryPath={selectedStoragePool.path}
          directorySelectionDisabled={(path) => isInvalidFileMoveDestination(entries, path)}
          directorySelectionDisabledReason={t("workspace.batch.invalidDestination")}
          onCancel={() => {
            if (!operationSubmitting) setAction(null);
          }}
          onSelect={({ path }) => {
            if (!entries.length) return;
            submitDialog(() => props.onRequestBatch(entries, "move", path));
          }}
        />
      );
    }

    const cancelButton = (
      <UiButton variant="secondary" type="button" className="secondary-button" onClick={closeActionDialog} disabled={operationSubmitting}>
        {t("common.actions.cancel")}
      </UiButton>
    );

    if (action.kind === "delete") {
      const { entries } = action;
      const directories = entries.filter((entry) => entry.kind === "directory").length;
      const title = entries.length > 1
        ? t("workspace.batch.deleteTitle", { count: entries.length })
        : entries[0]?.kind === "directory" ? t("workspace.actions.deleteFolderTitle") : t("workspace.actions.deleteTitle");
      const body = entries.length > 1
        ? t("workspace.batch.deleteBody", { files: entries.length - directories, directories })
        : t("workspace.actions.deleteBody", { name: entries[0]?.name ?? "" });

      function submitDelete() {
        if (!entries.length) return;
        submitDialog(() => entries.length === 1
          ? props.onRequestTrash(entries[0]!)
          : props.onRequestBatch(entries, "trash"));
      }

      return (
        <ModalPortal className="file-action-backdrop" role="presentation">
          <section ref={dialogRef} className="file-action-dialog" role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby="file-delete-title">
            <DialogHeader title={title} eyebrow={t("workspace.actions.delete")} headingId="file-delete-title" />
            <p className="file-action-copy">{body}</p>
            <DialogActions>
              {cancelButton}
              <UiButton variant="danger" type="button" className="danger-button" onClick={submitDelete} disabled={operationSubmitting} aria-busy={operationSubmitting || undefined}>
                {operationSubmitting ? t("common.actions.saving") : t("workspace.batch.confirmDelete")}
              </UiButton>
            </DialogActions>
          </section>
        </ModalPortal>
      );
    }

    const { prefix, title, eyebrow, route, fieldLabel, hint, submitLabel, invalid, request } = describeForm(action);
    function submitForm(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (invalid) return;
      submitDialog(request);
    }

    return (
      <ModalPortal className="file-action-backdrop" role="presentation">
        <form
          ref={(element) => { dialogRef.current = element; }}
          className={route ? "file-action-dialog transfer-dialog" : "file-action-dialog"}
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-labelledby={`${prefix}-title`}
          onSubmit={submitForm}
        >
          <DialogHeader title={title} eyebrow={eyebrow} headingId={`${prefix}-title`} />
          {route ? (
            <div className="file-transfer-route" aria-label={t("workspace.actions.transferPreview")}>
              <span>{route.source}</span>
              <FolderInput aria-hidden="true" size={15} />
              <strong>{route.target || t("workspace.actions.chooseFolder")}</strong>
            </div>
          ) : null}
          <Field className="file-action-field" label={fieldLabel}>
            <Input
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              {...(route ? { placeholder: "." } : {})}
              aria-describedby={`${prefix}-hint`}
            />
          </Field>
          <p id={`${prefix}-hint`} className="file-action-hint">{hint}</p>
          <DialogActions>
            {cancelButton}
            <UiButton variant="primary" type="submit" className="primary-button" disabled={operationSubmitting || invalid} aria-busy={operationSubmitting || undefined}>
              {operationSubmitting ? t("common.actions.saving") : submitLabel}
            </UiButton>
          </DialogActions>
        </form>
      </ModalPortal>
    );
  }

  return {
    dialogs: renderDialog(),
    operationSubmitting,
    openCreateFolderDialog,
    openRenameDialog,
    openDeleteDialog,
    openTransferDialog,
    openBatchMoveDialog,
    openBatchDeleteDialog,
    submitExtract
  };
}

function transferDestination(directory: string, entry: FileEntry, pool: StoragePool | undefined) {
  const relative = pool ? poolRelativePath(directory, pool.path) : directory;
  const raw = relative.trim().replace(/\\/gu, "/");
  const normalized = raw.replace(/^\.\//u, "").replace(/\/+$/u, "") || ".";
  const path = normalized === "." ? entry.name : `${normalized}/${entry.name}`;
  const invalid = !directory.trim() || raw.startsWith("/") || normalized.split("/").some((segment) => segment === ".." || segment === "");
  return { path, invalid: invalid || (pool ? joinNasPath(pool.path, path) : path) === entry.path };
}

function poolRelativePath(pathname: string, poolPath: string): string {
  if (pathname === poolPath) {
    return ".";
  }
  const prefix = `${poolPath}/`;
  return pathname.startsWith(prefix) ? pathname.slice(prefix.length) || "." : pathname;
}
