/**
 * [INPUT]: 应用级错误、成功和警告通知，以及各通知的关闭回调。
 * [OUTPUT]: 保持应用壳层样式与可访问性契约的通知区域。
 * [POS]: 通用应用通知展示边界，不负责通知状态生命周期。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import { AlertTriangle, CircleAlert, CircleCheck, X } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface AppNotificationRegionProps {
  error: string | null;
  successNotice: string | null;
  warningNotice: string | null;
  onDismissError: () => void;
  onDismissSuccess: () => void;
  onDismissWarning: () => void;
}

export function AppNotificationRegion({
  error,
  successNotice,
  warningNotice,
  onDismissError,
  onDismissSuccess,
  onDismissWarning
}: AppNotificationRegionProps) {
  const { t } = useTranslation();
  if (!error && !successNotice && !warningNotice) return null;

  const dismissLabel = t("common.actions.dismissNotification");
  return (
    <div className="app-notification-region" aria-live="polite" aria-atomic="false">
      {error ? (
        <section key={`error:${error}`} className="app-notification" data-tone="error" role="alert">
          <AlertTriangle aria-hidden="true" size={18} />
          <div>
            <strong>{t("notifications.errorTitle")}</strong>
            <span>{error}</span>
          </div>
          <UiButton iconOnly variant="ghost"
            type="button"
            onClick={onDismissError}
            aria-label={dismissLabel}
            data-tooltip={dismissLabel}
          >
            <X aria-hidden="true" size={15} />
          </UiButton>
        </section>
      ) : null}
      {successNotice ? (
        <section key={`success:${successNotice}`} className="app-notification" data-tone="success" role="status">
          <CircleCheck aria-hidden="true" size={18} />
          <div>
            <strong>{t("notifications.successTitle")}</strong>
            <span>{successNotice}</span>
          </div>
          <UiButton iconOnly variant="ghost"
            type="button"
            onClick={onDismissSuccess}
            aria-label={dismissLabel}
            data-tooltip={dismissLabel}
          >
            <X aria-hidden="true" size={15} />
          </UiButton>
        </section>
      ) : null}
      {warningNotice ? (
        <section key={`warning:${warningNotice}`} className="app-notification" data-tone="warning" role="status">
          <CircleAlert aria-hidden="true" size={18} />
          <div>
            <strong>{t("notifications.warningTitle")}</strong>
            <span>{warningNotice}</span>
          </div>
          <UiButton iconOnly variant="ghost"
            type="button"
            onClick={onDismissWarning}
            aria-label={dismissLabel}
            data-tooltip={dismissLabel}
          >
            <X aria-hidden="true" size={15} />
          </UiButton>
        </section>
      ) : null}
    </div>
  );
}
