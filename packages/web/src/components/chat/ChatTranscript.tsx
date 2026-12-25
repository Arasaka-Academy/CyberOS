/**
 * [INPUT]: 当前会话的消息、工具记录、审批和加载阶段。
 * [OUTPUT]: 局部骨架、消息列表、流式呈现和空态。
 * [POS]: 保留阅读位置、逐字呈现标识和通知观察标记。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { EmptyState } from "@cyberos/ui";
import { Bot, MessageSquare } from "lucide-react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { AgentToolActivity, StoragePool } from "../../api.js";
import type { AppStatus } from "../../config/status.js";
import { formatTime } from "../../i18n/format.js";
import type { TranscriptItem, TranscriptPhase } from "../../lib/transcript.js";
import { useNewContentReveal } from "../common/useContentReveal.js";
import { TextType } from "../react-bits/TextType.js";
import { ChatApprovals, type ChatApprovalProps } from "./ChatApprovals.js";
import { ChatMessageContent } from "./ChatMessageContent.js";
import { TranscriptSkeleton } from "./ChatPaneSkeleton.js";
import { ToolActivityLog } from "./ToolActivityLog.js";
import { useTranscriptScroll } from "./useTranscriptScroll.js";

export interface ChatTranscriptProps extends ChatApprovalProps {
  active: boolean;
  selectedRoot: StoragePool | undefined;
  activeSessionId: string;
  transcript: TranscriptItem[];
  transcriptPhase: TranscriptPhase;
  agentToolActivities?: AgentToolActivity[];
  status: AppStatus;
  transcriptRef: RefObject<HTMLDivElement | null>;
  onOpenWorkspacePath: (path: string) => void;
  transcriptLoading: boolean;
}

export function ChatTranscript({
  active, selectedRoot, activeSessionId, transcript, transcriptPhase, transcriptLoading, transcriptRef,
  agentToolActivities = [], status, onOpenWorkspacePath, locale, activeCapabilityApprovals, onApproveCapability, onRejectCapability
}: ChatTranscriptProps) {
  const { t } = useTranslation();
  useTranscriptScroll(transcriptRef, activeSessionId, active, transcript.at(-1), transcriptPhase === "ready");
  useNewContentReveal(transcriptRef, {
    items: activeCapabilityApprovals,
    scope: activeSessionId,
    selector: ".message-approval",
    enabled: active,
    ready: transcriptPhase === "ready"
  });
  const hasConversationContent = transcript.length > 0
    || activeCapabilityApprovals.length > 0
    || agentToolActivities.length > 0;
  const pathActions = { rootPath: selectedRoot?.path ?? null, onOpenWorkspacePath };

  return (
    <div
      ref={transcriptRef}
      className="transcript"
      role="log"
      aria-label={t("chat.transcript")}
      aria-busy={transcriptLoading}
    >
      {transcriptLoading ? <span className="visually-hidden" role="status">{t("status.loading")}</span> : null}
      <div className="transcript-content">
        {transcriptLoading ? <TranscriptSkeleton /> : hasConversationContent ? (
          <>
            {transcript.map((item) => (
              <article key={item.presentation?.key ?? item.id} data-transcript-id={item.id} aria-live={item.presentation ? "off" : undefined} className={`message message-${item.role}${item.streaming ? " is-streaming" : ""}`}>
                <div className="avatar" aria-hidden="true">
                  {item.role === "assistant" ? <Bot size={17} /> : <MessageSquare size={17} />}
                </div>
                <div>
                  <header>
                    <strong>{item.role === "assistant" ? t("chat.cyberosAgent") : t("chat.you")}</strong>
                    {item.streaming ? <span className="message-meta">{t("chat.streaming")}</span> : null}
                    <time>{formatTime(item.createdAt, locale)}</time>
                  </header>
                  {item.presentation ? <TextType
                    text={item.content}
                    initialContent={item.presentation.initialContent}
                    streaming={item.streaming === true}
                    active={active}
                    immediate={status === "cancelling" || status === "cancelled" || status === "error"}
                  >
                    {(content, typing) => <ChatMessageContent role={item.role} content={content} typing={typing} {...pathActions} />}
                  </TextType> : <ChatMessageContent role={item.role} content={item.content} {...pathActions} />}
                </div>
              </article>
            ))}
            <ChatApprovals
              key={activeSessionId}
              locale={locale}
              activeCapabilityApprovals={activeCapabilityApprovals}
              onApproveCapability={onApproveCapability}
              onRejectCapability={onRejectCapability}
            />
            <ToolActivityLog key={`${activeSessionId}:${agentToolActivities[0]?.id ?? ""}`} activities={agentToolActivities} />
          </>
        ) : transcriptPhase === "ready" ? (
          <EmptyState className="empty-state" icon={<Bot aria-hidden="true" size={22} />} title={t("chat.emptyTitle")}>
            <span>{t("chat.emptyBody")}</span>
          </EmptyState>
        ) : null}
      </div>
    </div>
  );
}
