/**
 * [INPUT]: 已恢复的会话快照游标、当前会话和状态回调。
 * [OUTPUT]: 会话 SSE 的事件、恢复结果和释放动作。
 * [POS]: 只在重新连接后校准任务，忽略切换、断开或新增事件后的过期响应。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { getSessions, type AgentEvent, type SessionSummary } from "../api.js";
import type { AppStatus } from "../config/status.js";
import { toErrorMessage } from "./format.js";

const AGENT_EVENT_TYPES = [
  "agent.started",
  "agent.message",
  "agent.completed",
  "agent.failed",
  "tool_call.started",
  "tool_call.completed",
  "tool_call.failed",
  "message_start",
  "message_update",
  "message_end",
  "tool_execution_start",
  "tool_execution_update",
  "tool_execution_end",
  "turn_start",
  "turn_end",
  "agent_end",
  "compaction_start",
  "compaction_end",
  "model_change",
  "thinking_level_change",
  "resource_error",
  "command.queued",
  "command.running",
  "command.completed",
  "command.failed",
  "approval.pending",
  "approval.updated",
  "job.running",
  "job.completed",
  "job.failed",
  "job.cancelled"
] as const;

export interface AgentSessionCursor {
  sessionId: string;
  afterId: number;
}

interface StreamCallbacks {
  activeSessionIdRef: { current: string };
  statusRef: { current: AppStatus };
  onStatus: (status: AppStatus) => void;
  onError: (message: string) => void;
  onEvent: (event: AgentEvent) => void;
  onNotificationEvent: (event: AgentEvent) => void;
  onReconnect: (sessions: SessionSummary[]) => void;
}

export function subscribeAgentSession({ sessionId, afterId }: AgentSessionCursor, context: StreamCallbacks) {
  const source = new EventSource(`/api/sessions/${sessionId}/events?after=${afterId}`);
  let lastEventId = afterId;
  let revision = 0;
  let reconnectPending = false;
  let statusBeforeReconnect: AppStatus | null = null;
  let disposed = false;
  const current = () => !disposed && context.activeSessionIdRef.current === sessionId;

  const handleEvent = (raw: MessageEvent<string>) => {
    if (!current()) return;
    const event = JSON.parse(raw.data) as AgentEvent;
    if (event.id <= lastEventId) return;
    lastEventId = event.id;
    revision += 1;
    if (event.audience === "notification") context.onNotificationEvent(event);
    else context.onEvent(event);
  };

  for (const eventType of AGENT_EVENT_TYPES) source.addEventListener(eventType, handleEvent);
  source.onopen = () => {
    if (!current() || !reconnectPending) return;
    reconnectPending = false;
    if (context.statusRef.current === "reconnecting") {
      context.onStatus(statusBeforeReconnect ?? "ready");
    }
    statusBeforeReconnect = null;
    const expectedRevision = revision;
    void getSessions().then((sessions) => {
      if (current() && revision === expectedRevision) context.onReconnect(sessions);
    }).catch((error: unknown) => {
      if (!current() || revision !== expectedRevision) return;
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    });
  };
  source.onerror = () => {
    if (!current()) return;
    reconnectPending = true;
    revision += 1;
    if (context.statusRef.current !== "reconnecting") {
      statusBeforeReconnect = context.statusRef.current;
    }
    context.onStatus("reconnecting");
  };

  return () => {
    disposed = true;
    source.close();
  };
}
