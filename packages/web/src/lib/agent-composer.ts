/**
 * [INPUT]: 任务状态、草稿和输入事件。
 * [OUTPUT]: 消息投递模式、发送内容与反馈状态。
 * [POS]: 聊天界面与会话运行时共用的纯函数。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { JobStatus } from "../api.js";
import type { AppStatus } from "../config/status.js";

export type AgentDeliveryMode = "prompt" | "steer" | "follow_up";
export type ComposerFeedbackState = "sending" | "queued" | "running" | "reconnecting";

interface ComposerKeyDownEvent {
  key: string;
  shiftKey: boolean;
  nativeEvent: { isComposing: boolean };
}

export function shouldSubmitComposerMessage(event: ComposerKeyDownEvent): boolean {
  return event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing;
}

export function composeAgentMessage(message: string, composerPath: string | null): string {
  return [composerPath, message.trim()].filter(Boolean).join("\n");
}

export function hasActiveAgentTurn(activeJobId: string | null, activeJobStatus: JobStatus | null): boolean {
  return activeJobId !== null && activeJobStatus === "running";
}

export function composerFeedbackState({
  activeJobId,
  activeJobStatus,
  messageSubmitting,
  status
}: {
  activeJobId: string | null;
  activeJobStatus: JobStatus | null;
  messageSubmitting: boolean;
  status: AppStatus;
}): ComposerFeedbackState | null {
  if (messageSubmitting) {
    return "sending";
  }
  if (!activeJobId) {
    return null;
  }
  if (status === "reconnecting") {
    return "reconnecting";
  }
  if (activeJobStatus === "queued") {
    return "queued";
  }
  if (activeJobStatus === "running" || (activeJobStatus === "waiting_approval" && status === "agent-running")) {
    return "running";
  }
  return null;
}
