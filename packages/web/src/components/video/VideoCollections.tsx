import { Button as UiButton, DialogHeader, Input } from "@cyberos/ui";
import type { MediaCollection } from "@cyberos/shared";
import { Film, Pencil, Plus, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { createCollection, deleteCollection, saveCollection } from "../../lib/video-api.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { useModalDialog } from "../workspace/useModalDialog.js";
import type { VideoLibrary } from "./useVideoLibrary.js";

export function VideoCollections({
  tv, collections, onOpen, onEdit
}: {
  tv: boolean;
  collections: MediaCollection[];
  onOpen: (id: string) => void;
  onEdit: (dialog: CollectionAction) => void;
}) {
  const { t } = useTranslation();
  return (
    <section className="video-collections" data-tv-region="collections">
      <header>
        <h3>{t("video.collections")}</h3>
        {!tv ? (
          <UiButton variant="plain" onClick={() => onEdit({ kind: "create" })} className="plain-button">
            <Plus size={17} />
            {t("video.newCollection")}
          </UiButton>
        ) : null}
      </header>
      {collections.map((c) => (
        <div key={c.id}>
          <UiButton variant="ghost"
            data-tv-focusable
            data-tv-collection={c.id}
            onClick={() => onOpen(c.id)} className="plain-button"
          >
            <Film size={24} />
            <strong>{c.name}</strong>
            <span>{c.titleIds.length}</span>
          </UiButton>
          {!tv && c.kind === "manual" ? (
            <>
              <UiButton iconOnly variant="plain"
                aria-label={t("video.rename")}
                data-tooltip={t("video.rename")}
                onClick={() => onEdit({ kind: "rename", collection: c })} className="plain-button"
              >
                <Pencil size={17} />
              </UiButton>
              <UiButton iconOnly variant="plain"
                aria-label={t("video.delete")}
                data-tooltip={t("video.delete")}
                onClick={() => onEdit({ kind: "delete", collection: c })} className="plain-button"
              >
                <Trash2 size={17} />
              </UiButton>
            </>
          ) : null}
        </div>
      ))}
    </section>
  );
}

export type CollectionAction =
  | { kind: "create" }
  | { kind: "rename" | "delete"; collection: MediaCollection };

export function VideoCollectionDialog({ dialog, onClose, busy, act }: {
  dialog: CollectionAction;
  onClose: () => void;
  busy: boolean;
  act: VideoLibrary["act"];
}) {
  const { t } = useTranslation();
  const ref = useModalDialog(onClose, busy);
  const deleting = dialog.kind === "delete";
  const label = t(deleting ? "video.delete" : dialog.kind === "rename" ? "video.rename" : "video.newCollection");

  function submit(name = "") {
    void act(async () => {
      if (dialog.kind === "delete") await deleteCollection(dialog.collection.id);
      else if (dialog.kind === "rename") await saveCollection(dialog.collection.id, { name });
      else await createCollection(name);
      onClose();
    });
  }

  return (
    <ModalPortal className="management-dialog-backdrop">
      <section className="music-dialog" ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <DialogHeader
          title={deleting ? dialog.collection.name : label}
          actions={
            <UiButton iconOnly variant="plain" className="plain-button" disabled={deleting && busy}
              onClick={onClose} aria-label={t("video.close")} data-tooltip={t("video.close")}>
              <X size={20} />
            </UiButton>
          }
        />
        {deleting ? (
          <>
            <p>{t("video.deleteConfirm")}</p>
            <UiButton variant="plain" disabled={busy} onClick={() => submit()} className="plain-button">
              <Trash2 size={17} />
              {t("video.delete")}
            </UiButton>
          </>
        ) : (
          <form onSubmit={(event) => {
            event.preventDefault();
            submit(String(new FormData(event.currentTarget).get("name") ?? ""));
          }}>
            <Input name="name" defaultValue={dialog.kind === "rename" ? dialog.collection.name : undefined}
              required maxLength={120} aria-label={t("video.name")} />
            <UiButton variant="primary" className="primary-button" disabled={busy}>
              <Plus size={16} />
              {t(dialog.kind === "rename" ? "video.save" : "video.create")}
            </UiButton>
          </form>
        )}
      </section>
    </ModalPortal>
  );
}
