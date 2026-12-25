/**
 * [INPUT]: 当前会话、工作区路径、聊天记录分发与队列刷新动作。
 * [OUTPUT]: 消息投递、活动任务、重试和工具记录。
 * [POS]: 维护单轮任务与草稿，通过会话运行时接收快照和增量。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useRef, useState, type Dispatch, type FormEvent } from "react";
import {
  cancelJob, retryAgentJob, sendAgentSessionCommand, sendMessage,
  type AgentEvent, type AgentToolActivity, type Session, type SessionSummary, type SessionTranscriptSnapshot
} from "../api.js";
import type { AppStatus } from "../config/status.js";
import { composeAgentMessage, hasActiveAgentTurn, type AgentDeliveryMode } from "./agent-composer.js";
import {
  EMPTY_ACTIVE_AGENT_JOB,
  markActiveAgentJobRunning,
  markActiveAgentJobWaitingApproval,
  settleActiveAgentJob,
  targetsActiveAgentJob,
  type ActiveAgentJobState
} from "./agent-job-state.js";
import { eventToTranscriptMessage, getEventJobId, reduceAgentToolActivities } from "./events.js";
import { toErrorMessage } from "./format.js";
import type { TranscriptAction, TranscriptPhase } from "./transcript.js";

interface AgentTurnOptions {
  session: Session | null;
  sessionViewRequestId: { current: number };
  transcriptPhase: TranscriptPhase;
  workspaceContextRef: { current: { currentPath: string } };
  reloadSessions: () => Promise<boolean>;
  refreshWorkQueues: () => Promise<void>;
  onStatus: (status: AppStatus) => void;
  onError: (message: string | null) => void;
}

export function useAgentTurn(options: AgentTurnOptions, dispatchTranscript: Dispatch<TranscriptAction>) {
  const [message, setMessage] = useState("");
  const [composerPath, setComposerPath] = useState<string | null>(null);
  const [messageSubmitting, setMessageSubmitting] = useState(false);
  const [activeAgentJob, setActiveAgentJob] = useState<ActiveAgentJobState>(EMPTY_ACTIVE_AGENT_JOB);
  const [agentToolActivities, setAgentToolActivities] = useState<AgentToolActivity[]>([]);
  const [retryJobId, setRetryJobId] = useState<string | null>(null);
  const activeAgentJobRef = useRef<ActiveAgentJobState>(EMPTY_ACTIVE_AGENT_JOB);
  const toolActivityJobIdRef = useRef<string | null>(null);
  const current = { ...options, message, composerPath, messageSubmitting, activeAgentJob, retryJobId };
  const runtimeRef = useRef(current);
  runtimeRef.current = current;

  const commitActiveAgentJob = useCallback((next: ActiveAgentJobState) => {
    if (next.id && next.id !== toolActivityJobIdRef.current) {
      toolActivityJobIdRef.current = next.id;
      setAgentToolActivities([]);
    }
    activeAgentJobRef.current = next;
    setActiveAgentJob(next);
  }, []);

  const transitionActiveAgentJob = useCallback((transition: (current: ActiveAgentJobState) => ActiveAgentJobState) => {
    commitActiveAgentJob(transition(activeAgentJobRef.current));
  }, [commitActiveAgentJob]);

  const clearTurnHistory = useCallback(() => {
    setAgentToolActivities([]);
    setRetryJobId(null);
    setMessageSubmitting(false);
  }, []);

  const resetActiveTurn = useCallback(() => {
    commitActiveAgentJob(EMPTY_ACTIVE_AGENT_JOB);
    setComposerPath(null);
  }, [commitActiveAgentJob]);

  const restoreSessionJob = useCallback(({ activeJob }: Pick<SessionSummary, "activeJob">): void => {
    commitActiveAgentJob({
      id: activeJob?.id ?? null,
      status: activeJob?.status ?? null
    });
    if (activeJob?.status === "running" || activeJob?.capabilityInteraction === "automatic") {
      runtimeRef.current.onStatus("agent-running");
    } else if (activeJob?.status === "queued") {
      runtimeRef.current.onStatus("queued");
    } else {
      runtimeRef.current.onStatus("ready");
    }
  }, [commitActiveAgentJob]);

  const restoreTurn = useCallback((snapshot: SessionTranscriptSnapshot) => {
    restoreSessionJob(snapshot);
    setAgentToolActivities(snapshot.liveEvents.reduce(reduceAgentToolActivities, []));
  }, [restoreSessionJob]);

  const onEvent = useCallback((sessionId: string, event: AgentEvent) => {
    const context = runtimeRef.current;
    const transcriptMessage = eventToTranscriptMessage(event);
    if (transcriptMessage) {
      dispatchTranscript({ type: "event", sessionId, message: transcriptMessage, runId: event.runId });
    } else if (event.type === "message_start" || event.type === "message_update" || event.type === "message_end") {
      dispatchTranscript({ type: "stream", sessionId, event });
    }
    setAgentToolActivities((current) => reduceAgentToolActivities(current, event));
    const eventJobId = getEventJobId(event);
    if (event.type === "job.running") {
      context.onStatus("agent-running");
      transitionActiveAgentJob((current) => markActiveAgentJobRunning(current, eventJobId));
      setRetryJobId(null);
    }
    const targetsCurrentJob = targetsActiveAgentJob(activeAgentJobRef.current, eventJobId);
    if ((event.type === "job.completed" || event.type === "job.failed" || event.type === "job.cancelled") && targetsCurrentJob) {
      dispatchTranscript({ type: "settle", sessionId });
      setAgentToolActivities((current) => current.map((tool) => tool.status === "running" ? { ...tool, status: "failed" } : tool));
      transitionActiveAgentJob((current) => settleActiveAgentJob(current, eventJobId));
      if (event.type === "job.completed") {
        context.onStatus("ready");
        void context.refreshWorkQueues();
        void context.reloadSessions();
      } else if (event.type === "job.failed") {
        context.onStatus("error");
        if (eventJobId && event.payload.retryable === true) setRetryJobId(eventJobId);
      } else {
        context.onStatus("cancelled");
      }
    }
    if (event.type === "approval.pending" || event.type === "approval.updated") {
      if (targetsCurrentJob && (event.type === "approval.pending" || event.payload.interaction)) {
        transitionActiveAgentJob((current) => markActiveAgentJobWaitingApproval(current, eventJobId));
      }
      if (targetsCurrentJob) context.onStatus(event.payload.interaction === "automatic" ? "agent-running" : "ready");
      void Promise.all([context.refreshWorkQueues(), context.reloadSessions()]);
    }
  }, [dispatchTranscript, transitionActiveAgentJob]);

  const submitMessage = useCallback(async (event: FormEvent<HTMLFormElement>, deliveryMode: AgentDeliveryMode) => {
    event.preventDefault();
    const context = runtimeRef.current;
    const typedContent = context.message.trim();
    const attachedPath = context.composerPath;
    const content = composeAgentMessage(typedContent, attachedPath);
    if (!context.session || !content || context.messageSubmitting || context.transcriptPhase === "loading") return;

    const activeTurn = hasActiveAgentTurn(context.activeAgentJob.id, context.activeAgentJob.status);
    if (context.activeAgentJob.id && !activeTurn) return;
    // A switch can return to the same session before the previous request settles.
    const requestId = context.sessionViewRequestId.current;
    const isQueuedInput = activeTurn && deliveryMode !== "prompt";
    const now = new Date().toISOString();
    const optimisticMessage = {
      id: `local:${now}`,
      role: "user" as const,
      content,
      createdAt: now,
      sequence: null,
      turnSequence: null
    };

    setMessageSubmitting(true);
    setMessage("");
    setComposerPath(null);
    context.onError(null);
    if (!isQueuedInput) {
      dispatchTranscript({ type: "optimistic", sessionId: context.session.id, message: optimisticMessage });
      context.onStatus("queued");
    }
    try {
      if (isQueuedInput) {
        await sendAgentSessionCommand(context.session.id, deliveryMode, { content });
        return;
      }
      const result = await sendMessage(
        context.session.id,
        content,
        context.workspaceContextRef.current.currentPath
      );
      if (context.sessionViewRequestId.current !== requestId) return;
      dispatchTranscript({
        type: "acknowledge",
        sessionId: context.session.id,
        optimisticId: optimisticMessage.id,
        message: result.transcriptMessage
      });
      transitionActiveAgentJob((current) => current.status === "running"
        ? current
        : { id: result.job.id, status: result.job.status });
      void context.reloadSessions();
    } catch (error: unknown) {
      if (context.sessionViewRequestId.current !== requestId) return;
      if (!isQueuedInput) {
        dispatchTranscript({ type: "rollback", sessionId: context.session.id, optimisticId: optimisticMessage.id });
      }
      setMessage((current) => current.length > 0 ? current : typedContent);
      setComposerPath((current) => current ?? attachedPath);
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    } finally {
      if (context.sessionViewRequestId.current === requestId) setMessageSubmitting(false);
    }
  }, [dispatchTranscript, transitionActiveAgentJob]);

  const cancelActiveJob = useCallback(async () => {
    const context = runtimeRef.current;
    if (!context.activeAgentJob.id || !context.session) return;
    const requestId = context.sessionViewRequestId.current;
    try {
      context.onStatus("cancelling");
      if (hasActiveAgentTurn(context.activeAgentJob.id, context.activeAgentJob.status)) {
        await sendAgentSessionCommand(context.session.id, "abort");
      } else {
        await cancelJob(context.activeAgentJob.id);
      }
    } catch (error: unknown) {
      if (context.sessionViewRequestId.current !== requestId) return;
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }
  }, []);

  const retryInterruptedJob = useCallback(async () => {
    const context = runtimeRef.current;
    if (!context.retryJobId) return;
    const requestId = context.sessionViewRequestId.current;
    try {
      const result = await retryAgentJob(context.retryJobId);
      if (context.sessionViewRequestId.current !== requestId) return;
      setRetryJobId(null);
      transitionActiveAgentJob((current) => current.status === "running"
        ? current
        : { id: result.job.id, status: result.job.status });
      dispatchTranscript({
        type: "event",
        sessionId: result.job.sessionId,
        message: result.transcriptMessage
      });
      context.onStatus("queued");
    } catch (error: unknown) {
      if (context.sessionViewRequestId.current !== requestId) return;
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }
  }, [dispatchTranscript, transitionActiveAgentJob]);

  return {
    clearTurnHistory, resetActiveTurn, restoreTurn, restoreSessionJob, onEvent,
    agentToolActivities, message, setMessage, composerPath, setComposerPath, messageSubmitting,
    activeJobId: activeAgentJob.id, activeJobStatus: activeAgentJob.status, retryJobId,
    submitMessage, cancelActiveJob, retryInterruptedJob
  };
}
