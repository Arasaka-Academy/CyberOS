/**
 * [INPUT]: 会话工作区上下文、队列刷新能力、通知跳转协作和界面状态回调。
 * [OUTPUT]: ChatPane 所需的会话、Transcript、Agent job、消息和会话操作。
 * [POS]: 聊天与 Agent 会话领域运行时边界，负责 SSE、会话恢复和消息投递。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useEffect, useReducer, useRef, useState, type FormEvent } from "react";
import {
  cancelJob,
  createSession,
  deleteSession,
  getApprovals,
  getSessions,
  getTranscript,
  retryAgentJob,
  sendAgentSessionCommand,
  sendMessage,
  type AgentEvent,
  type AgentToolActivity,
  type CapabilityApproval,
  type Session,
  type SessionSummary,
  type SessionTranscriptSnapshot
} from "../api.js";
import type { AgentDeliveryMode } from "../components/chat/ChatPane.js";
import type { AppStatus } from "../config/status.js";
import { composeAgentMessage, hasActiveAgentTurn } from "./agent-composer.js";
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
import { loadNotificationSession, notificationSessionId, writeNotificationSessionLocation } from "./notification-navigation.js";
import { isAgentSession } from "./session.js";
import { initialTranscriptState, transcriptReducer, type TranscriptState } from "./transcript.js";
import { joinNasPath } from "./uploads.js";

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

export interface AgentWorkspaceContext {
  storagePoolId: string;
  currentPath: string;
}

export interface UseAgentSessionRuntimeOptions {
  workspaceContextRef: { current: AgentWorkspaceContext };
  activeSessionIdRef: { current: string };
  sessionRef: { current: Session | null };
  selectedStoragePoolIdRef: { current: string };
  refreshCurrentFileListing: () => Promise<boolean>;
  refreshWorkQueues: () => Promise<void>;
  onNotificationEvent: (event: AgentEvent) => void;
  onSetCapabilityApprovals: (approvals: CapabilityApproval[]) => void;
  onPrepareNotificationSession: () => void;
  onOpenAgent: () => void;
  onMobileView: (view: "chat" | "workspace") => void;
  statusRef: { current: AppStatus };
  onStatus: (status: AppStatus) => void;
  onError: (message: string | null) => void;
  translate: (key: string) => string;
}

export interface AgentSessionRuntimeState {
  sessions: SessionSummary[];
  initialSessionLoading: boolean;
  activeSessionId: string;
  activeSessionIdRef: { current: string };
  session: Session | null;
  transcript: TranscriptState["messages"];
  transcriptPhase: TranscriptState["phase"];
  transcriptRef: { current: HTMLDivElement | null };
  agentToolActivities: AgentToolActivity[];
  message: string;
  setMessage: (message: string) => void;
  composerPath: string | null;
  setComposerPath: (path: string | null) => void;
  messageSubmitting: boolean;
  activeJobId: string | null;
  activeJobStatus: ActiveAgentJobState["status"];
  retryJobId: string | null;
  reloadSessions: () => Promise<boolean>;
  onSessionUpdate: (session: Session) => void;
  selectSession: (session: SessionSummary) => Promise<void>;
  openBrowserNotificationSession: (sessionId: string) => Promise<void>;
  createAgent: () => Promise<void>;
  deleteActiveSession: () => Promise<void>;
  submitMessage: (event: FormEvent<HTMLFormElement>, deliveryMode: AgentDeliveryMode) => Promise<void>;
  cancelActiveJob: () => Promise<void>;
  retryInterruptedJob: () => Promise<void>;
}

interface AgentSessionRuntimeContext extends UseAgentSessionRuntimeOptions {
  activeSessionId: string;
  session: Session | null;
  transcriptState: TranscriptState;
  message: string;
  composerPath: string | null;
  messageSubmitting: boolean;
  activeAgentJob: ActiveAgentJobState;
  retryJobId: string | null;
}

export function useAgentSessionRuntime(options: UseAgentSessionRuntimeOptions): AgentSessionRuntimeState {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [initialSessionLoading, setInitialSessionLoading] = useState(true);
  const [activeSessionId, setActiveSessionId] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [transcriptState, dispatchTranscript] = useReducer(transcriptReducer, initialTranscriptState);
  const [message, setMessage] = useState("");
  const [composerPath, setComposerPath] = useState<string | null>(null);
  const [messageSubmitting, setMessageSubmitting] = useState(false);
  const [activeAgentJob, setActiveAgentJob] = useState<ActiveAgentJobState>(EMPTY_ACTIVE_AGENT_JOB);
  const [agentToolActivities, setAgentToolActivities] = useState<AgentToolActivity[]>([]);
  const [retryJobId, setRetryJobId] = useState<string | null>(null);
  const [sessionEventCursor, setSessionEventCursor] = useState<{ sessionId: string; afterId: number } | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const sessionViewRequestId = useRef(0);
  const notificationNavigationRequestId = useRef(0);
  const activeAgentJobRef = useRef<ActiveAgentJobState>(EMPTY_ACTIVE_AGENT_JOB);
  const toolActivityJobIdRef = useRef<string | null>(null);
  const runtimeRef = useRef<AgentSessionRuntimeContext | null>(null);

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

  runtimeRef.current = {
    ...options,
    activeSessionId,
    session,
    transcriptState,
    message,
    composerPath,
    messageSubmitting,
    activeAgentJob,
    retryJobId
  };
  options.sessionRef.current = session;

  const beginSessionViewRequest = useCallback((): number => {
    sessionViewRequestId.current += 1;
    setSessionEventCursor(null);
    setAgentToolActivities([]);
    setRetryJobId(null);
    return sessionViewRequestId.current;
  }, []);

  const isCurrentSessionViewRequest = useCallback((requestId: number): boolean => {
    return sessionViewRequestId.current === requestId;
  }, []);

  const reloadSessions = useCallback(async (): Promise<boolean> => {
    const nextSessions = await getSessions();
    setSessions(nextSessions);
    return true;
  }, []);

  const restoreSessionJob = useCallback(({ activeJob }: Pick<SessionSummary, "activeJob">): void => {
    commitActiveAgentJob({
      id: activeJob?.id ?? null,
      status: activeJob?.status ?? null
    });
    if (activeJob?.status === "running" || activeJob?.capabilityInteraction === "automatic") {
      runtimeRef.current?.onStatus("agent-running");
    } else if (activeJob?.status === "queued") {
      runtimeRef.current?.onStatus("queued");
    } else {
      runtimeRef.current?.onStatus("ready");
    }
  }, [commitActiveAgentJob]);

  const restoreTranscriptSnapshot = useCallback((sessionId: string, snapshot: SessionTranscriptSnapshot): void => {
    dispatchTranscript({ type: "snapshot", sessionId, messages: snapshot.transcript });
    for (const event of snapshot.liveEvents) {
      dispatchTranscript({ type: "stream", sessionId, event, origin: "snapshot" });
    }
    restoreSessionJob(snapshot);
    setAgentToolActivities(snapshot.liveEvents.reduce(reduceAgentToolActivities, []));
    setSessionEventCursor({ sessionId, afterId: snapshot.lastEventId });
  }, [restoreSessionJob]);

  const onSessionUpdate = useCallback((nextSession: Session) => {
    setSession((current) => current?.id === nextSession.id ? nextSession : current);
  }, []);

  const selectSession = useCallback(async (nextSession: SessionSummary) => {
    const context = runtimeRef.current!;
    if (nextSession.id === context.activeSessionId) return;

    const sessionRequestId = beginSessionViewRequest();
    try {
      context.onStatus("loading");
      context.onError(null);
      context.activeSessionIdRef.current = nextSession.id;
      context.onSetCapabilityApprovals([]);
      commitActiveAgentJob(EMPTY_ACTIVE_AGENT_JOB);
      setSession(nextSession);
      setActiveSessionId(nextSession.id);
      setComposerPath(null);
      dispatchTranscript({ type: "begin", sessionId: nextSession.id });
      const nextTranscript = await getTranscript(nextSession.id);
      if (!isCurrentSessionViewRequest(sessionRequestId)) return;
      restoreTranscriptSnapshot(nextSession.id, nextTranscript);
      writeNotificationSessionLocation(nextSession.id);
    } catch (error: unknown) {
      if (!isCurrentSessionViewRequest(sessionRequestId)) return;
      dispatchTranscript({ type: "failed", sessionId: nextSession.id });
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }
  }, [beginSessionViewRequest, commitActiveAgentJob, isCurrentSessionViewRequest, restoreTranscriptSnapshot]);

  const openBrowserNotificationSession = useCallback(async (sessionId: string): Promise<void> => {
    const context = runtimeRef.current!;
    const navigationRequestId = ++notificationNavigationRequestId.current;
    const currentViewRequestId = sessionViewRequestId.current;
    try {
      const loaded = await loadNotificationSession(sessionId);
      if (
        notificationNavigationRequestId.current !== navigationRequestId
        || !isCurrentSessionViewRequest(currentViewRequestId)
      ) return;
      beginSessionViewRequest();
      context.onPrepareNotificationSession();
      context.onOpenAgent();
      context.onError(null);
      context.onSetCapabilityApprovals([]);
      commitActiveAgentJob(EMPTY_ACTIVE_AGENT_JOB);
      context.activeSessionIdRef.current = sessionId;
      setSession(loaded.session);
      setActiveSessionId(sessionId);
      setComposerPath(null);
      setSessions((current) => current.some((item) => item.id === sessionId)
        ? current
        : [{
            ...loaded.session,
            createdAt: loaded.session.createdAt ?? "",
            updatedAt: loaded.session.updatedAt ?? "",
            firstMessage: null,
            lastMessage: null,
            pendingApprovalCount: 0
          }, ...current]);
      dispatchTranscript({ type: "begin", sessionId });
      restoreTranscriptSnapshot(sessionId, loaded.snapshot);
      writeNotificationSessionLocation(sessionId);
      void context.refreshWorkQueues();
    } catch {
      if (
        notificationNavigationRequestId.current === navigationRequestId
        && isCurrentSessionViewRequest(currentViewRequestId)
      ) {
        context.onError(context.translate("browserNotifications.conversationUnavailable"));
      }
    }
  }, [beginSessionViewRequest, commitActiveAgentJob, isCurrentSessionViewRequest, restoreTranscriptSnapshot]);

  const createAgent = useCallback(async () => {
    const context = runtimeRef.current!;
    const sessionRequestId = beginSessionViewRequest();
    context.onStatus("creating-agent");
    context.onError(null);
    dispatchTranscript({ type: "prepare" });
    let nextSession: Session | null = null;
    try {
      nextSession = await createSession(joinNasPath(
        context.workspaceContextRef.current.storagePoolId || ".",
        context.workspaceContextRef.current.currentPath || "."
      ));
      if (!isCurrentSessionViewRequest(sessionRequestId)) {
        await reloadSessions();
        return;
      }
      context.activeSessionIdRef.current = nextSession.id;
      context.onSetCapabilityApprovals([]);
      commitActiveAgentJob(EMPTY_ACTIVE_AGENT_JOB);
      setSession(nextSession);
      setActiveSessionId(nextSession.id);
      setComposerPath(null);
      dispatchTranscript({ type: "begin", sessionId: nextSession.id });
      const [nextSessions, nextTranscript] = await Promise.all([
        getSessions(),
        getTranscript(nextSession.id)
      ]);
      if (!isCurrentSessionViewRequest(sessionRequestId)) return;
      setSessions(nextSessions);
      restoreTranscriptSnapshot(nextSession.id, nextTranscript);
      context.onMobileView("chat");
      writeNotificationSessionLocation(nextSession.id);
    } catch (error: unknown) {
      if (!isCurrentSessionViewRequest(sessionRequestId)) return;
      dispatchTranscript({ type: "failed", sessionId: nextSession?.id ?? null });
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }
  }, [beginSessionViewRequest, commitActiveAgentJob, isCurrentSessionViewRequest, reloadSessions, restoreTranscriptSnapshot]);

  const loadSessionIntoView = useCallback(async (nextSession: Session | SessionSummary): Promise<void> => {
    const context = runtimeRef.current!;
    const sessionRequestId = beginSessionViewRequest();
    context.activeSessionIdRef.current = nextSession.id;
    context.onSetCapabilityApprovals([]);
    commitActiveAgentJob(EMPTY_ACTIVE_AGENT_JOB);
    setSession(nextSession);
    setActiveSessionId(nextSession.id);
    dispatchTranscript({ type: "begin", sessionId: nextSession.id });
    try {
      const nextTranscript = await getTranscript(nextSession.id);
      if (!isCurrentSessionViewRequest(sessionRequestId)) return;
      restoreTranscriptSnapshot(nextSession.id, nextTranscript);
      setComposerPath(null);
      writeNotificationSessionLocation(nextSession.id);
    } catch (error: unknown) {
      if (isCurrentSessionViewRequest(sessionRequestId)) {
        dispatchTranscript({ type: "failed", sessionId: nextSession.id });
      }
      throw error;
    }
  }, [beginSessionViewRequest, commitActiveAgentJob, isCurrentSessionViewRequest, restoreTranscriptSnapshot]);

  const deleteActiveSession = useCallback(async () => {
    const context = runtimeRef.current!;
    if (!context.activeSessionId) return;

    context.onStatus("loading");
    context.onError(null);
    try {
      await deleteSession(context.activeSessionId);
      const remainingSessions = await getSessions();
      const nextAgentSession = remainingSessions.find(isAgentSession);
      const nextSession = nextAgentSession ?? (await createSession("."));
      const nextSessions = nextAgentSession ? remainingSessions : await getSessions();
      setSessions(nextSessions);
      commitActiveAgentJob(EMPTY_ACTIVE_AGENT_JOB);
      setMessage("");
      setComposerPath(null);
      await loadSessionIntoView(nextSession);
      await context.refreshWorkQueues();
      context.onStatus("ready");
      context.onMobileView("chat");
    } catch (error: unknown) {
      context.onError(toErrorMessage(error));
      context.onStatus("error");
      void reloadSessions();
    }
  }, [commitActiveAgentJob, loadSessionIntoView, reloadSessions]);

  const submitMessage = useCallback(async (event: FormEvent<HTMLFormElement>, deliveryMode: AgentDeliveryMode) => {
    event.preventDefault();
    const context = runtimeRef.current!;
    const typedContent = context.message.trim();
    const attachedPath = context.composerPath;
    const content = composeAgentMessage(typedContent, attachedPath);
    if (!context.session || !content || context.messageSubmitting || context.transcriptState.phase === "loading") return;

    const activeTurn = hasActiveAgentTurn(context.activeAgentJob.id, context.activeAgentJob.status);
    if (context.activeAgentJob.id && !activeTurn) return;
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
      dispatchTranscript({
        type: "acknowledge",
        sessionId: context.session.id,
        optimisticId: optimisticMessage.id,
        message: result.transcriptMessage
      });
      transitionActiveAgentJob((current) => current.status === "running"
        ? current
        : { id: result.job.id, status: result.job.status });
      void reloadSessions();
    } catch (error: unknown) {
      if (!isQueuedInput) {
        dispatchTranscript({ type: "rollback", sessionId: context.session.id, optimisticId: optimisticMessage.id });
      }
      setMessage((current) => current.length > 0 ? current : typedContent);
      setComposerPath((current) => current ?? attachedPath);
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    } finally {
      setMessageSubmitting(false);
    }
  }, [reloadSessions, transitionActiveAgentJob]);

  const cancelActiveJob = useCallback(async () => {
    const context = runtimeRef.current!;
    if (!context.activeAgentJob.id || !context.session) return;
    try {
      context.onStatus("cancelling");
      if (hasActiveAgentTurn(context.activeAgentJob.id, context.activeAgentJob.status)) {
        await sendAgentSessionCommand(context.session.id, "abort");
      } else {
        await cancelJob(context.activeAgentJob.id);
      }
    } catch (error: unknown) {
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }
  }, []);

  const retryInterruptedJob = useCallback(async () => {
    const context = runtimeRef.current!;
    if (!context.retryJobId) return;
    const result = await retryAgentJob(context.retryJobId);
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
  }, [transitionActiveAgentJob]);

  useEffect(() => {
    let active = true;
    const context = runtimeRef.current!;
    const sessionRequestId = beginSessionViewRequest();
    let transcriptSessionId: string | null = null;
    dispatchTranscript({ type: "prepare" });

    async function loadRootWorkspace() {
      context.onStatus("loading");
      context.onError(null);
      const nextSessions = await getSessions();
      if (!active || !isCurrentSessionViewRequest(sessionRequestId)) return;
      let nextSession: Session | SessionSummary | null = nextSessions.find(isAgentSession) ?? null;
      let nextSessionList = nextSessions;
      let linkedSnapshot: SessionTranscriptSnapshot | null = null;
      const requestedSessionId = notificationSessionId(window.location.search);
      if (requestedSessionId) {
        try {
          const linked = await loadNotificationSession(requestedSessionId);
          if (!active || !isCurrentSessionViewRequest(sessionRequestId)) return;
          nextSession = linked.session;
          linkedSnapshot = linked.snapshot;
          if (!nextSessionList.some((item) => item.id === linked.session.id)) {
            nextSessionList = [{
              ...linked.session,
              createdAt: linked.session.createdAt ?? "",
              updatedAt: linked.session.updatedAt ?? "",
              firstMessage: null,
              lastMessage: null,
              pendingApprovalCount: 0
            }, ...nextSessionList];
          }
          context.onOpenAgent();
        } catch {
          context.onError(context.translate("browserNotifications.conversationUnavailable"));
        }
      }

      if (!nextSession) {
        nextSession = await createSession(".");
        nextSessionList = await getSessions();
      }
      if (!active || !isCurrentSessionViewRequest(sessionRequestId)) return;

      transcriptSessionId = nextSession.id;
      setSessions(nextSessionList);
      context.activeSessionIdRef.current = nextSession.id;
      setSession(nextSession);
      setActiveSessionId(nextSession.id);
      setComposerPath(null);
      dispatchTranscript({ type: "begin", sessionId: nextSession.id });
      const [nextTranscript, nextApprovals] = await Promise.allSettled([
        linkedSnapshot ? Promise.resolve(linkedSnapshot) : getTranscript(nextSession.id),
        getApprovals(nextSession.id)
      ]);
      if (!active || !isCurrentSessionViewRequest(sessionRequestId)) return;
      if (nextTranscript.status === "rejected") throw nextTranscript.reason;
      restoreTranscriptSnapshot(nextSession.id, nextTranscript.value);
      if (requestedSessionId) writeNotificationSessionLocation(nextSession.id);
      if (nextApprovals.status === "fulfilled") context.onSetCapabilityApprovals(nextApprovals.value.capabilityApprovals);
      else context.onError(toErrorMessage(nextApprovals.reason));
      void context.refreshWorkQueues();
    }

    loadRootWorkspace().catch((error: unknown) => {
      if (!active || !isCurrentSessionViewRequest(sessionRequestId)) return;
      dispatchTranscript({ type: "failed", sessionId: transcriptSessionId });
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }).finally(() => {
      if (active) setInitialSessionLoading(false);
    });

    return () => {
      active = false;
    };
  }, [beginSessionViewRequest, isCurrentSessionViewRequest, restoreTranscriptSnapshot]);

  const eventSessionId = session?.id ?? null;
  useEffect(() => {
    if (!eventSessionId || sessionEventCursor?.sessionId !== eventSessionId) return;
    const context = runtimeRef.current!;
    setRetryJobId(null);
    const sessionId = eventSessionId;
    const source = new EventSource(`/api/sessions/${sessionId}/events?after=${sessionEventCursor.afterId}`);
    let lastEventId = sessionEventCursor.afterId;
    let connectionRevision = 0;
    let eventRevision = 0;
    let reconnectPending = false;
    let statusBeforeReconnect: AppStatus | null = null;
    let disposed = false;

    const handleEvent = (raw: MessageEvent<string>) => {
      if (disposed || context.activeSessionIdRef.current !== sessionId) return;
      const parsed = JSON.parse(raw.data) as AgentEvent;
      const eventRunId = parsed.runId;
      if (parsed.id <= lastEventId) return;
      lastEventId = parsed.id;
      eventRevision += 1;
      if (parsed.audience === "notification") {
        context.onNotificationEvent(parsed);
        return;
      }

      const transcriptMessage = eventToTranscriptMessage(parsed);
      if (transcriptMessage) {
        dispatchTranscript({ type: "event", sessionId, message: transcriptMessage, runId: eventRunId });
      } else if (parsed.type === "message_start" || parsed.type === "message_update" || parsed.type === "message_end") {
        dispatchTranscript({ type: "stream", sessionId, event: parsed });
      }
      setAgentToolActivities((current) => reduceAgentToolActivities(current, parsed));
      const eventJobId = getEventJobId(parsed);
      if (parsed.type === "job.running") {
        context.onStatus("agent-running");
        transitionActiveAgentJob((current) => markActiveAgentJobRunning(current, eventJobId));
        setRetryJobId(null);
      }
      const targetsCurrentJob = targetsActiveAgentJob(activeAgentJobRef.current, eventJobId);
      if ((parsed.type === "job.completed" || parsed.type === "job.failed" || parsed.type === "job.cancelled") && targetsCurrentJob) {
        dispatchTranscript({ type: "settle", sessionId });
        setAgentToolActivities((current) => current.map((tool) => tool.status === "running" ? { ...tool, status: "failed" } : tool));
      }
      if (parsed.type === "job.completed" && targetsCurrentJob) {
        context.onStatus("ready");
        transitionActiveAgentJob((current) => settleActiveAgentJob(current, eventJobId));
        void context.refreshWorkQueues();
        void reloadSessions();
      }
      if (parsed.type === "job.failed" && targetsCurrentJob) {
        context.onStatus("error");
        transitionActiveAgentJob((current) => settleActiveAgentJob(current, eventJobId));
        if (eventJobId && parsed.payload.retryable === true) setRetryJobId(eventJobId);
      }
      if (parsed.type === "job.cancelled" && targetsCurrentJob) {
        context.onStatus("cancelled");
        transitionActiveAgentJob((current) => settleActiveAgentJob(current, eventJobId));
      }
      if (parsed.type === "approval.pending" || parsed.type === "approval.updated") {
        if (targetsCurrentJob && (parsed.type === "approval.pending" || parsed.payload.interaction)) {
          transitionActiveAgentJob((current) => markActiveAgentJobWaitingApproval(current, eventJobId));
        }
        if (targetsCurrentJob) context.onStatus(parsed.payload.interaction === "automatic" ? "agent-running" : "ready");
        void Promise.all([context.refreshWorkQueues(), reloadSessions()]);
      }
    };

    for (const eventType of AGENT_EVENT_TYPES) source.addEventListener(eventType, handleEvent);
    source.onopen = () => {
      if (disposed || context.activeSessionIdRef.current !== sessionId || !reconnectPending) return;
      reconnectPending = false;
      if (context.statusRef.current === "reconnecting") {
        context.onStatus(statusBeforeReconnect ?? "ready");
      }
      statusBeforeReconnect = null;
      const expectedConnectionRevision = connectionRevision;
      const expectedEventRevision = eventRevision;
      const expectedSessionId = sessionId;
      void getSessions().then((nextSessions) => {
        if (
          disposed
          || connectionRevision !== expectedConnectionRevision
          || eventRevision !== expectedEventRevision
          || context.activeSessionIdRef.current !== expectedSessionId
        ) return;
        setSessions(nextSessions);
        const hydratedSession = nextSessions.find((item) => item.id === expectedSessionId);
        if (hydratedSession) {
          setSession(hydratedSession);
          restoreSessionJob(hydratedSession);
        } else {
          context.onStatus("ready");
        }
      }).catch((error: unknown) => {
        if (
          disposed
          || connectionRevision !== expectedConnectionRevision
          || eventRevision !== expectedEventRevision
          || context.activeSessionIdRef.current !== expectedSessionId
        ) return;
        context.onError(toErrorMessage(error));
        context.onStatus("error");
      });
    };
    source.onerror = () => {
      if (disposed || context.activeSessionIdRef.current !== sessionId) return;
      reconnectPending = true;
      connectionRevision += 1;
      if (context.statusRef.current !== "reconnecting") {
        statusBeforeReconnect = context.statusRef.current;
      }
      context.onStatus("reconnecting");
    };

    return () => {
      disposed = true;
      source.close();
    };
  }, [eventSessionId, reloadSessions, restoreSessionJob, sessionEventCursor, transitionActiveAgentJob]);

  return {
    sessions,
    initialSessionLoading,
    activeSessionId,
    activeSessionIdRef: options.activeSessionIdRef,
    session,
    transcript: transcriptState.messages,
    transcriptPhase: transcriptState.phase,
    transcriptRef,
    agentToolActivities,
    message,
    setMessage,
    composerPath,
    setComposerPath,
    messageSubmitting,
    activeJobId: activeAgentJob.id,
    activeJobStatus: activeAgentJob.status,
    retryJobId,
    reloadSessions,
    onSessionUpdate,
    selectSession,
    openBrowserNotificationSession,
    createAgent,
    deleteActiveSession,
    submitMessage,
    cancelActiveJob,
    retryInterruptedJob
  };
}
