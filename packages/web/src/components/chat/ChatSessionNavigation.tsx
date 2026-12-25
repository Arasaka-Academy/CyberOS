/**
 * [INPUT]: 普通会话列表、当前会话、应用状态和导航动作。
 * [OUTPUT]: 桌面导航轨、共享会话列表、响应式标题与会话弹窗。
 * [POS]: 会话选择和删除确认共用当前会话与加载约束。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader } from "@cyberos/ui";
import { Bell, Bot, MessageSquare, Plus, Settings, Trash2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { SessionSummary, SystemPowerAction } from "../../api.js";
import type { AppStatus } from "../../config/status.js";
import { formatDate, formatRelativeTime } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { sessionTitle } from "../../lib/session.js";
import { MobileAppHeader, useAppHeadingFocus } from "../../mobile/MobileAppHeader.js";
import { BrandLogo } from "../common/BrandLogo.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { PowerControl } from "../power/PowerControl.js";
import { PanelHeaderAction, PanelHeaderActions } from "../workspace/PanelHeader.js";
import { useModalDialog } from "../workspace/useModalDialog.js";

interface SessionListProps {
  sessions: SessionSummary[];
  activeSessionId: string;
  locale: SupportedLocale;
  onSelectSession: (session: SessionSummary) => void;
}

export interface ChatSessionProps extends SessionListProps {
  active: boolean;
  activeSessionSummary: SessionSummary | undefined;
  status: AppStatus;
  onCreateAgent: () => void;
  onDeleteSession: () => void;
  onOpenSettings: () => void;
  onOpenNotifications: () => void;
  onRequestSystemPower: (action: SystemPowerAction) => Promise<boolean>;
  notificationUnreadCount: number;
  playbackEntry?: ReactNode;
  voiceEntry?: ReactNode;
}

export function agentSessionHeaderTitle(
  session: SessionSummary | undefined,
  newSessionTitle: string,
  workspaceFallback: string,
  voiceTitle = "System voice session"
): string {
  if (session?.kind === "voice") return voiceTitle;
  if (!session?.firstMessage?.trim() && !session?.lastMessage?.trim()) {
    return newSessionTitle;
  }
  return sessionTitle(session, workspaceFallback);
}

function SessionList({ sessions, activeSessionId, locale, onSelectSession }: SessionListProps) {
  const { t } = useTranslation();
  const workspaceAgentTitle = t("chat.workspaceAgent");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <nav className="session-list" aria-label={t("chat.agentSessions")}>
      {sessions.map((item) => {
        const title = sessionTitle(item, workspaceAgentTitle);
        const relativeTime = formatRelativeTime(item.updatedAt, locale, now);
        const baseLabel = `${title} - ${relativeTime} (${formatDate(item.updatedAt, locale)})`;
        const label = item.pendingApprovalCount > 0
          ? `${baseLabel}; ${t("chat.pendingApprovalCount", { count: item.pendingApprovalCount })}`
          : baseLabel;

        return (
          <UiButton variant="ghost"
            key={item.id}
            type="button"
            className={item.id === activeSessionId ? "session-item is-active" : "session-item"}
            onClick={() => onSelectSession(item)}
            data-tooltip={label}
            aria-label={label}
            aria-current={item.id === activeSessionId ? "page" : undefined}
          >
            <span className="session-number" aria-hidden="true" />
            <Bot aria-hidden="true" size={19} />
            {item.pendingApprovalCount > 0 ? (
              <span className="session-approval-badge" aria-hidden="true">
                {item.pendingApprovalCount > 9 ? "9+" : item.pendingApprovalCount}
              </span>
            ) : null}
          </UiButton>
        );
      })}
    </nav>
  );
}

export function ChatSessionRail({
  onCreateAgent, status, onOpenNotifications, notificationUnreadCount, voiceEntry,
  playbackEntry, onOpenSettings, onRequestSystemPower, ...list
}: Omit<ChatSessionProps, "active" | "activeSessionSummary" | "onDeleteSession">) {
  const { t } = useTranslation();
  return (
    <aside className="agent-list" aria-label={t("chat.agentSessions")}>
      <div className="brand">
        <BrandLogo className="agent-brand-logo" />
        <h1 className="visually-hidden">{t("common.appName")}</h1>
      </div>

      <div className="agent-list-head">
        <UiButton iconOnly variant="ghost"
          type="button"
          onClick={onCreateAgent}
          data-tooltip={t("common.actions.newAgent")}
          aria-label={t("common.actions.newAgent")}
        >
          <Plus aria-hidden="true" size={18} />
        </UiButton>
      </div>

      <SessionList {...list} />

      <div className="agent-footer">
        <div
          className="agent-status-indicator"
          data-state={status}
          role="status"
          data-tooltip={t(`status.${status}`)}
          aria-label={t(`status.${status}`)}
        >
          <span aria-hidden="true" />
        </div>
        <UiButton variant="ghost"
          className="agent-notification-button"
          type="button"
          onClick={onOpenNotifications}
          data-tooltip={t("notifications.center.open")}
          aria-label={t("notifications.center.openWithCount", { count: notificationUnreadCount })}
        >
          <Bell aria-hidden="true" size={18} />
          {notificationUnreadCount > 0 ? (
            <span className="notification-badge" aria-hidden="true">
              {notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}
            </span>
          ) : null}
        </UiButton>
        {voiceEntry}
        {playbackEntry}
        {/* Keep focus on the trigger while loading so the dialog can restore it on close. */}
        <UiButton iconOnly variant="ghost"
          className="settings-button agent-settings-button"
          type="button"
          onClick={onOpenSettings}
          data-tooltip={t("common.actions.systemSettings")}
          aria-label={t("common.actions.systemSettings")}
        >
          <Settings aria-hidden="true" size={18} />
        </UiButton>
        <PowerControl onRequest={onRequestSystemPower} />
      </div>
    </aside>
  );
}

type ChatSessionHeaderProps = SessionListProps & Pick<ChatSessionProps,
  "active" | "activeSessionSummary" | "onCreateAgent" | "onDeleteSession" | "voiceEntry"
> & { compact: boolean; deleteDisabled: boolean };

export function ChatSessionHeader({
  active, activeSessionSummary, activeSessionId, sessions, locale, compact, deleteDisabled,
  onCreateAgent, onSelectSession, onDeleteSession, voiceEntry
}: ChatSessionHeaderProps) {
  const { t } = useTranslation();
  const headingRef = useAppHeadingFocus();
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const sessionsRef = useModalDialog(() => setSessionsOpen(false), false, sessionsOpen && active);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const deleteRef = useModalDialog(() => setDeleteConfirmOpen(false), false, deleteConfirmOpen && active);
  const activeSessionTitle = agentSessionHeaderTitle(
    activeSessionSummary, t("chat.newSessionTitle"), t("chat.workspaceAgent"), t("settings.audio.voiceSession")
  );
  const activeSessionIndex = sessions.findIndex((item) => item.id === activeSessionId);
  const activeSessionCode = String(Math.max(0, activeSessionIndex) + 1).padStart(2, "0");

  useLayoutEffect(() => {
    setDeleteConfirmOpen(false);
  }, [activeSessionId]);

  return (
    <>
      {compact ? <MobileAppHeader
        className="chat-header"
        icon={<Bot size={20} />}
        title={t("mobile.agent")}
        subtitle={activeSessionTitle}
        headingRef={headingRef}
        actions={<PanelHeaderActions label={t("mobile.more")}>
          {voiceEntry}
          <PanelHeaderAction mobilePrimary label={t("mobile.sessions")} onClick={() => setSessionsOpen(true)}><MessageSquare size={20} aria-hidden="true" /></PanelHeaderAction>
          <PanelHeaderAction label={t("chat.deleteSession")} disabled={deleteDisabled} onClick={() => setDeleteConfirmOpen(true)}><Trash2 size={18} aria-hidden="true" /></PanelHeaderAction>
        </PanelHeaderActions>}
      /> : <header className="chat-header app-titlebar">
        <span className="chat-header-index" aria-hidden="true">{activeSessionCode}</span>
        <div className="chat-header-copy">
          <h2 ref={headingRef}>{activeSessionTitle}</h2>
        </div>
        <UiButton variant="ghost" iconOnly
          type="button"
          className="icon-button chat-delete-session-button"
          onClick={() => setDeleteConfirmOpen(true)}
          disabled={deleteDisabled}
          data-tooltip={deleteDisabled && activeSessionSummary ? t("chat.deleteSessionBusy") : t("chat.deleteSession")}
          aria-label={t("chat.deleteSession")}
        >
          <Trash2 aria-hidden="true" size={17} />
        </UiButton>
      </header>}
      {compact && sessionsOpen ? (
        <ModalPortal
          className="mobile-sessions-backdrop"
          onRequestClose={() => setSessionsOpen(false)}
          onMouseDown={() => setSessionsOpen(false)}
        >
          <section
            ref={sessionsRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-sessions-title"
            className="mobile-sessions-dialog"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <DialogHeader
              title={t("mobile.sessions")}
              headingId="mobile-sessions-title"
              actions={
                <UiButton iconOnly variant="ghost" type="button" onClick={() => setSessionsOpen(false)} aria-label={t("common.actions.close")}>
                  <X size={20} aria-hidden="true" />
                </UiButton>
              }
            />
            <UiButton
              variant="secondary"
              type="button"
              className="secondary-button"
              onClick={() => {
                onCreateAgent();
                setSessionsOpen(false);
              }}
            >
              <Plus size={18} aria-hidden="true" />
              {t("common.actions.newAgent")}
            </UiButton>
            <SessionList
              sessions={sessions}
              activeSessionId={activeSessionId}
              locale={locale}
              onSelectSession={(item) => {
                onSelectSession(item);
                setSessionsOpen(false);
              }}
            />
          </section>
        </ModalPortal>
      ) : null}
      {deleteConfirmOpen ? (
        <ModalPortal className="session-delete-backdrop" role="presentation" onRequestClose={() => setDeleteConfirmOpen(false)}>
          <section
            ref={deleteRef}
            tabIndex={-1}
            className="session-delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-delete-title"
          >
            <DialogHeader title={t("chat.deleteSessionTitle")} eyebrow={<>{t("chat.deleteSessionEyebrow")}</>} headingId="session-delete-title" />
            <p>{t("chat.deleteSessionBody", { title: activeSessionTitle })}</p>
            <DialogActions>
              <UiButton variant="secondary" type="button" className="secondary-button" onClick={() => setDeleteConfirmOpen(false)}>
                {t("common.actions.cancel")}
              </UiButton>
              <UiButton variant="danger"
                type="button"
                className="danger-button"
                disabled={deleteDisabled}
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  onDeleteSession();
                }}
              >
                <Trash2 aria-hidden="true" size={15} />
                <span>{t("chat.confirmDeleteSession")}</span>
              </UiButton>
            </DialogActions>
          </section>
        </ModalPortal>
      ) : null}
    </>
  );
}
