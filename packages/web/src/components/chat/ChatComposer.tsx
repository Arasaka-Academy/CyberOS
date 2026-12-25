/**
 * [INPUT]: 受控草稿、附件、投递反馈和任务操作。
 * [OUTPUT]: 固定操作行、消息投递与键盘交互。
 * [POS]: 切换会话时只重置投递方式，保留输入框与焦点。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import { Bot, CircleStop, CornerDownLeft, ListEnd, LoaderCircle, MessageSquarePlus, RotateCcw, Send, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { JobStatus, ModelProviderSettings } from "../../api.js";
import { providerLabel } from "../../config/settings.js";
import type { AppStatus } from "../../config/status.js";
import { hasActiveAgentTurn, shouldSubmitComposerMessage, type AgentDeliveryMode, type ComposerFeedbackState } from "../../lib/agent-composer.js";

export interface ChatComposerProps {
  activeSessionId: string;
  message: string;
  composerPath: string | null;
  status: AppStatus;
  modelSettings: ModelProviderSettings | null;
  activeJobId: string | null;
  activeJobStatus: JobStatus | null;
  retryJobId?: string | null;
  messageSubmitting: boolean;
  hasSession: boolean;
  onSubmitMessage: (event: FormEvent<HTMLFormElement>, deliveryMode: AgentDeliveryMode) => void;
  onMessageChange: (message: string) => void;
  onClearComposerPath: () => void;
  onCancelActiveJob: () => void;
  onRetryInterruptedJob?: () => void;
  composerFeedback: ComposerFeedbackState | null;
  transcriptLoading: boolean;
}

const deliveryModes = [
  { mode: "steer", label: "chat.steer", Icon: CornerDownLeft },
  { mode: "follow_up", label: "chat.followUp", Icon: ListEnd }
] as const;

export function composerFeedbackLabel(state: ComposerFeedbackState | null, t: (key: string) => string): string | null {
  return state ? t(`chat.messageStatus.${state}`) : null;
}

export function ChatComposer({
  activeSessionId, message, composerPath, status, modelSettings, activeJobId, activeJobStatus,
  retryJobId, messageSubmitting, hasSession, onSubmitMessage, onMessageChange, onClearComposerPath,
  onCancelActiveJob, onRetryInterruptedJob, composerFeedback, transcriptLoading
}: ChatComposerProps) {
  const { t } = useTranslation();
  const [deliveryMode, setDeliveryMode] = useState<Exclude<AgentDeliveryMode, "prompt">>("follow_up");
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeAgentTurn = hasActiveAgentTurn(activeJobId, activeJobStatus);
  const composerStatusId = "composer-status";
  const ComposerIcon = composerFeedback ? LoaderCircle : Send;
  const composerIconClass = composerFeedback ? "composer-spinner" : undefined;
  const composerStatusLabel = composerFeedbackLabel(composerFeedback, t);
  const modelRoute = modelSettings
    ? `${providerLabel(modelSettings.providerName, t)}/${modelSettings.model || t("settings.modelProvider.notSet")}`
    : t("settings.modelProvider.notLoaded");

  useLayoutEffect(() => {
    setDeliveryMode("follow_up");
  }, [activeSessionId]);

  useEffect(() => {
    if (composerPath) {
      composerTextareaRef.current?.focus();
    }
  }, [composerPath]);

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composerPath && !message && (event.key === "Backspace" || event.key === "Delete")) {
      event.preventDefault();
      onClearComposerPath();
      return;
    }
    if (!shouldSubmitComposerMessage(event)) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        if (transcriptLoading) {
          event.preventDefault();
          return;
        }
        onSubmitMessage(event, activeAgentTurn ? deliveryMode : "prompt");
      }}
      aria-busy={messageSubmitting}
    >
      {composerPath ? (
        <div className="composer-path-block" role="group" aria-label={t("workspace.actions.sendPathToAgent")}>
          <div className="composer-path-content">
            <MessageSquarePlus aria-hidden="true" size={15} />
            <code data-tooltip={composerPath}>{composerPath}</code>
          </div>
          <UiButton iconOnly variant="ghost"
            type="button"
            className="composer-path-remove"
            onClick={onClearComposerPath}
            data-tooltip={t("common.actions.removePath")}
            aria-label={t("common.actions.removePath")}
          >
            <X aria-hidden="true" size={14} />
          </UiButton>
        </div>
      ) : null}
      <textarea
        ref={composerTextareaRef}
        value={message}
        onChange={(event) => onMessageChange(event.target.value)}
        onKeyDown={handleComposerKeyDown}
        placeholder={t("chat.messagePlaceholder")}
        aria-label={t("chat.messageAria")}
        aria-describedby={composerFeedback ? composerStatusId : undefined}
        rows={3}
      />
      <div className="composer-footer">
        <div
          id={composerStatusId}
          className={composerFeedback ? "composer-status" : "composer-model-config"}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-state={composerFeedback ?? undefined}
          data-tooltip={composerStatusLabel ? `${composerStatusLabel} · ${modelRoute}` : modelRoute}
        >
          {composerFeedback ? (
            <LoaderCircle aria-hidden="true" className="composer-spinner" size={14} />
          ) : (
            <Bot aria-hidden="true" size={14} />
          )}
          <span>{composerStatusLabel ?? modelRoute}</span>
        </div>
        <div className="composer-actions">
          {activeAgentTurn ? (
            <div className="composer-delivery" role="group" aria-label={t("chat.deliveryMode")}>
              {deliveryModes.map(({ mode, label, Icon }) => (
                <UiButton
                  key={mode}
                  variant="ghost"
                  type="button"
                  className={deliveryMode === mode ? "is-active" : ""}
                  aria-pressed={deliveryMode === mode}
                  onClick={() => setDeliveryMode(mode)}
                  data-tooltip={t(label)}
                  aria-label={t(label)}
                >
                  <Icon aria-hidden="true" size={15} />
                  <span className="visually-hidden">{t(label)}</span>
                </UiButton>
              ))}
            </div>
          ) : null}
          {retryJobId ? (
            <UiButton variant="secondary"
              className="secondary-button"
              type="button"
              onClick={onRetryInterruptedJob}
              disabled={transcriptLoading}
              aria-label={t("chat.retryInterrupted")}
              data-tooltip={t("chat.retryInterrupted")}
            >
              <RotateCcw aria-hidden="true" size={16} />
              <span>{t("chat.retry")}</span>
            </UiButton>
          ) : null}
          <UiButton variant="secondary"
            className="secondary-button"
            type="button"
            onClick={onCancelActiveJob}
            disabled={!activeJobId || status === "cancelling"}
            aria-label={t("common.actions.stop")}
            data-tooltip={t("common.actions.stop")}
          >
            <CircleStop aria-hidden="true" size={16} />
            <span>{t("common.actions.stop")}</span>
          </UiButton>
          <UiButton variant="primary"
            className="primary-button"
            type="submit"
            disabled={
              !hasSession
              || (!message.trim() && !composerPath)
              || messageSubmitting
              || transcriptLoading
              || status === "cancelling"
              || (activeJobId !== null && !activeAgentTurn)
            }
            aria-busy={messageSubmitting || undefined}
            aria-label={t("common.actions.send")}
            data-tooltip={t("common.actions.send")}
          >
            <ComposerIcon aria-hidden="true" className={composerIconClass} size={16} />
            <span>{t("common.actions.send")}</span>
          </UiButton>
        </div>
      </div>
    </form>
  );
}
