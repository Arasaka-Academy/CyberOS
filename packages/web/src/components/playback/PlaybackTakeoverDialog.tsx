import { Button as UiButton, DialogActions } from "@cyberos/ui";
import { ModalPortal } from "../common/ModalPortal.js";
import { useTranslation } from "react-i18next";
import { useModalDialog } from "../workspace/useModalDialog.js";

export function PlaybackTakeoverDialog({
  title,
  body,
  busy = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const ref = useModalDialog(onCancel, busy);
  return (
    <ModalPortal
      className="management-dialog-backdrop music-dialog-backdrop"
      role="presentation"
    >
      <section
        className="music-dialog"
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="music-takeover-title"
      >
        <h2 id="music-takeover-title">{title}</h2>
        <p>{body}</p>
        <DialogActions>
          <UiButton variant="plain" type="button" disabled={busy} onClick={onCancel} className="plain-button">
            {t("common.actions.cancel")}
          </UiButton>
          <UiButton variant="primary"
            className="primary-button"
            type="button"
            disabled={busy}
            onClick={onConfirm}
          >
            {t("music.switchPlayback")}
          </UiButton>
        </DialogActions>
      </section>
    </ModalPortal>
  );
}
