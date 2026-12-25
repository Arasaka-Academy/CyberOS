import { Button as UiButton } from "@cyberos/ui";
import { CircleAlert, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoLibraryStatus, PhotoWorkerHealth } from "../../api.js";
import { photoRuntimeAlert, retryCountdown } from "./photo-library.js";

export function PhotoRuntimeAlert({ status, workerHealth }: {
  status: PhotoLibraryStatus | null;
  workerHealth: PhotoWorkerHealth | null;
}) {
  const { t } = useTranslation();
  const [clock, setClock] = useState(() => Date.now());
  const [runtimeAlertOpen, setRuntimeAlertOpen] = useState(false);
  const runtimeAlertRef = useRef<HTMLDivElement | null>(null);
  const runtimeAlertTriggerRef = useRef<HTMLButtonElement | null>(null);
  const runtimeAlert = photoRuntimeAlert(status, workerHealth);
  const runtimeAlertLabel = runtimeAlert
    ? [
        t(`settings.photos.states.${runtimeAlert.state}`),
        t(`settings.photos.workerStates.${runtimeAlert.workerStatus}`),
        runtimeAlert.error,
        runtimeAlert.errorCode,
        runtimeAlert.nextRetryAt ? t("workspace.photos.retryIn", { value: retryCountdown(runtimeAlert.nextRetryAt, clock) }) : null
      ].filter(Boolean).join(" · ")
    : null;
  const hasRuntimeAlert = runtimeAlert !== null;
  useEffect(() => {
    if (!status?.nextRetryAt) return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [status?.nextRetryAt]);
  useEffect(() => {
    if (!hasRuntimeAlert) setRuntimeAlertOpen(false);
  }, [hasRuntimeAlert]);

  useEffect(() => {
    if (!runtimeAlertOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || !runtimeAlertRef.current?.contains(target)) {
        setRuntimeAlertOpen(false);
      }
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setRuntimeAlertOpen(false);
      runtimeAlertTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [runtimeAlertOpen]);

  if (!runtimeAlert || !runtimeAlertLabel) return null;
  return (
    <div ref={runtimeAlertRef} className="photo-runtime-alert-popover">
      <UiButton iconOnly variant="ghost"
        ref={runtimeAlertTriggerRef}
        className={`photo-runtime-alert${runtimeAlertOpen ? " is-open" : ""}`}
        data-tone={runtimeAlert.tone}
        type="button"
        data-tooltip={runtimeAlertLabel}
        aria-label={t("workspace.photos.runtimeAlert", { details: runtimeAlertLabel })}
        aria-haspopup="dialog"
        aria-expanded={runtimeAlertOpen}
        aria-controls="photo-runtime-alert-details"
        onClick={() => setRuntimeAlertOpen((open) => !open)}
      >
        <CircleAlert aria-hidden="true" size={15} />
      </UiButton>
      {runtimeAlertOpen ? (
        <div
          id="photo-runtime-alert-details"
          className="photo-runtime-alert-details"
          data-tone={runtimeAlert.tone}
          role="dialog"
          aria-labelledby="photo-runtime-alert-title"
        >
          <div className="photo-runtime-alert-heading">
            <strong id="photo-runtime-alert-title">{t("workspace.photos.runtimeAlertTitle")}</strong>
            <UiButton iconOnly variant="ghost"
              type="button"
              onClick={() => {
                setRuntimeAlertOpen(false);
                runtimeAlertTriggerRef.current?.focus();
              }}
              data-tooltip={t("workspace.photos.closeRuntimeAlert")}
              aria-label={t("workspace.photos.closeRuntimeAlert")}
            >
              <X aria-hidden="true" size={14} />
            </UiButton>
          </div>
          <p>{runtimeAlert.error ?? t("workspace.photos.runtimeAlertFallback")}</p>
          <dl>
            <div>
              <dt>{t("workspace.photos.runtimeAlertState")}</dt>
              <dd>{t(`settings.photos.states.${runtimeAlert.state}`)}</dd>
            </div>
            <div>
              <dt>{t("workspace.photos.runtimeAlertWorker")}</dt>
              <dd>{t(`settings.photos.workerStates.${runtimeAlert.workerStatus}`)}</dd>
            </div>
            {runtimeAlert.errorCode ? (
              <div>
                <dt>{t("workspace.photos.runtimeAlertCode")}</dt>
                <dd><code>{runtimeAlert.errorCode}</code></dd>
              </div>
            ) : null}
            {runtimeAlert.nextRetryAt ? (
              <div>
                <dt>{t("workspace.photos.runtimeAlertRetry")}</dt>
                <dd>{retryCountdown(runtimeAlert.nextRetryAt, clock)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
