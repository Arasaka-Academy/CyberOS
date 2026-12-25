/**
 * [INPUT]: 受控会话、消息、审批和输入草稿。
 * [OUTPUT]: 首屏骨架及桌面和窄屏聊天区域。
 * [POS]: 聊天视图组合，保留会话切换期间的导航与输入焦点。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useTranslation } from "react-i18next";
import { composerFeedbackState } from "../../lib/agent-composer.js";
import { isAgentSession } from "../../lib/session.js";
import { useMobileNavigation } from "../../mobile/MobileNavigation.js";
import { ChatComposer, type ChatComposerProps } from "./ChatComposer.js";
import { ChatPaneSkeleton } from "./ChatPaneSkeleton.js";
import { ChatSessionHeader, ChatSessionRail, type ChatSessionProps } from "./ChatSessionNavigation.js";
import { ChatTranscript, type ChatTranscriptProps } from "./ChatTranscript.js";

export { composeAgentMessage, composerFeedbackState, hasActiveAgentTurn, shouldSubmitComposerMessage, type AgentDeliveryMode } from "../../lib/agent-composer.js";
export { composerFeedbackLabel } from "./ChatComposer.js";
export { ChatMessageContent } from "./ChatMessageContent.js";
export { agentSessionHeaderTitle } from "./ChatSessionNavigation.js";

type ChatPaneProps = ChatSessionProps
  & Omit<ChatTranscriptProps, "transcriptLoading">
  & Omit<ChatComposerProps, "composerFeedback" | "transcriptLoading">
  & { initialDataLoading?: boolean };

export function ChatPane(props: ChatPaneProps) {
  const { t } = useTranslation();
  const compact = useMobileNavigation()?.compact ?? false;
  if (props.initialDataLoading) return <ChatPaneSkeleton active={props.active} />;

  const {
    active, activeSessionId, activeSessionSummary, sessions, locale, status, voiceEntry,
    onCreateAgent, onSelectSession, onDeleteSession, transcriptPhase
  } = props;
  const sessionList = { activeSessionId, sessions: sessions.filter(isAgentSession), locale, onSelectSession, onCreateAgent };
  const transcriptLoading = transcriptPhase === "idle" || transcriptPhase === "loading";
  const composerFeedback = composerFeedbackState(props);
  const deleteDisabled = transcriptLoading || !activeSessionSummary || activeSessionSummary.kind === "voice"
    || composerFeedback !== null || status === "cancelling";

  return (
    <section
      className={`chat-pane ${active ? "is-mobile-active" : ""}`}
      aria-hidden={compact && !active ? true : undefined}
      inert={compact && !active ? true : undefined}
      aria-label={t("chat.agents")}
    >
      {!compact ? (
        <ChatSessionRail
          {...sessionList}
          status={status}
          voiceEntry={voiceEntry}
          playbackEntry={props.playbackEntry}
          onOpenSettings={props.onOpenSettings}
          onOpenNotifications={props.onOpenNotifications}
          onRequestSystemPower={props.onRequestSystemPower}
          notificationUnreadCount={props.notificationUnreadCount}
        />
      ) : null}
      {!compact || active ? (
        <section className="chat-main" aria-label={t("chat.agentChat")}>
          <ChatSessionHeader
            {...sessionList}
            active={active}
            compact={compact}
            activeSessionSummary={activeSessionSummary}
            voiceEntry={voiceEntry}
            deleteDisabled={deleteDisabled}
            onDeleteSession={onDeleteSession}
          />
          <ChatTranscript {...props} transcriptLoading={transcriptLoading} />
          <ChatComposer {...props} composerFeedback={composerFeedback} transcriptLoading={transcriptLoading} />
        </section>
      ) : null}
    </section>
  );
}
