/**
 * [INPUT]: 工作区路径、队列刷新、通知跳转和界面回调。
 * [OUTPUT]: 会话列表刷新与目标查找、会话导航、聊天记录与 Agent 任务和投递状态。
 * [POS]: 应用级会话运行时，先恢复快照再接入当前会话的单路 SSE。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  createSession, deleteSession, getApprovals, getSessions, getTranscript,
  type AgentEvent, type CapabilityApproval, type Session, type SessionSummary, type SessionTranscriptSnapshot
} from "../api.js";
import type { AppStatus } from "../config/status.js";
import { subscribeAgentSession, type AgentSessionCursor } from "./agent-session-stream.js";
import { toErrorMessage } from "./format.js";
import { loadNotificationSession, notificationSessionId, writeNotificationSessionLocation } from "./notification-navigation.js";
import { isAgentSession } from "./session.js";
import { initialTranscriptState, transcriptReducer, type TranscriptState } from "./transcript.js";
import { joinNasPath } from "./uploads.js";
import { useAgentTurn } from "./use-agent-turn.js";

export interface AgentWorkspaceContext {
  storagePoolId: string;
  currentPath: string;
}

export interface UseAgentSessionRuntimeOptions {
  workspaceContextRef: { current: AgentWorkspaceContext };
  activeSessionIdRef: { current: string };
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

type AgentTurnState = Pick<ReturnType<typeof useAgentTurn>,
  "agentToolActivities" | "message" | "setMessage" | "composerPath" | "setComposerPath" |
  "messageSubmitting" | "activeJobId" | "activeJobStatus" | "retryJobId" |
  "submitMessage" | "cancelActiveJob" | "retryInterruptedJob"
>;

export interface AgentSessionRuntimeState extends AgentTurnState {
  sessions: SessionSummary[];
  initialSessionLoading: boolean;
  activeSessionId: string;
  activeSessionIdRef: { current: string };
  session: Session | null;
  transcript: TranscriptState["messages"];
  transcriptPhase: TranscriptState["phase"];
  transcriptRef: { current: HTMLDivElement | null };
  reloadSessions: () => Promise<boolean>;
  findSessionAndRefreshList: (sessionId: string) => Promise<SessionSummary | undefined>;
  onSessionUpdate: (session: Session) => void;
  selectSession: (session: SessionSummary) => Promise<void>;
  openBrowserNotificationSession: (sessionId: string) => Promise<void>;
  createAgent: () => Promise<void>;
  deleteActiveSession: () => Promise<void>;
}

export function sessionWorkspacePath(storagePoolId: string, relativePath: string): string {
  if (!storagePoolId) return ".";
  return joinNasPath(storagePoolId, relativePath);
}

export function includeLinkedSession(sessions: SessionSummary[], session: Session): SessionSummary[] {
  if (sessions.some((item) => item.id === session.id)) return sessions;
  return [{
    ...session,
    createdAt: session.createdAt ?? "",
    updatedAt: session.updatedAt ?? "",
    firstMessage: null,
    lastMessage: null,
    pendingApprovalCount: 0
  }, ...sessions];
}

export function useAgentSessionRuntime(options: UseAgentSessionRuntimeOptions): AgentSessionRuntimeState {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [initialSessionLoading, setInitialSessionLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [transcriptState, dispatchTranscript] = useReducer(transcriptReducer, initialTranscriptState);
  const activeSessionId = session?.id ?? "";
  const [sessionEventCursor, setSessionEventCursor] = useState<AgentSessionCursor | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const sessionViewRequestId = useRef(0);
  const notificationNavigationRequestId = useRef(0);
  const runtimeRef = useRef(options);
  runtimeRef.current = options;

  const reloadSessions = useCallback(async (): Promise<boolean> => {
    const nextSessions = await getSessions();
    setSessions(nextSessions);
    return true;
  }, []);

  const findSessionAndRefreshList = useCallback(async (sessionId: string) => {
    const nextSessions = await getSessions();
    const target = nextSessions.find((item) => item.id === sessionId);
    if (target) setSessions(nextSessions);
    return target;
  }, []);

  const {
    clearTurnHistory, resetActiveTurn, restoreTurn, restoreSessionJob, onEvent, ...turn
  } = useAgentTurn({
    ...options, session, sessionViewRequestId, transcriptPhase: transcriptState.phase, reloadSessions
  }, dispatchTranscript);
  const { setMessage, setComposerPath } = turn;

  const beginSessionViewRequest = useCallback((): number => {
    sessionViewRequestId.current += 1;
    setSessionEventCursor(null);
    clearTurnHistory();
    return sessionViewRequestId.current;
  }, [clearTurnHistory]);

  const isCurrentSessionViewRequest = useCallback((requestId: number): boolean => {
    return sessionViewRequestId.current === requestId;
  }, []);

  const activateSession = useCallback((nextSession: Session) => {
    const context = runtimeRef.current;
    context.activeSessionIdRef.current = nextSession.id;
    context.onSetCapabilityApprovals([]);
    resetActiveTurn();
    setSession(nextSession);
    dispatchTranscript({ type: "begin", sessionId: nextSession.id });
  }, [resetActiveTurn]);

  const restoreTranscriptSnapshot = useCallback((sessionId: string, snapshot: SessionTranscriptSnapshot): void => {
    dispatchTranscript({ type: "snapshot", sessionId, messages: snapshot.transcript });
    for (const event of snapshot.liveEvents) {
      dispatchTranscript({ type: "stream", sessionId, event, origin: "snapshot" });
    }
    restoreTurn(snapshot);
    setSessionEventCursor({ sessionId, afterId: snapshot.lastEventId });
  }, [restoreTurn]);

  const onSessionUpdate = useCallback((nextSession: Session) => {
    setSession((current) => current?.id === nextSession.id ? nextSession : current);
  }, []);

  const loadSessionIntoView = useCallback(async (nextSession: Session) => {
    const requestId = beginSessionViewRequest();
    activateSession(nextSession);
    try {
      const snapshot = await getTranscript(nextSession.id);
      if (!isCurrentSessionViewRequest(requestId)) return false;
      restoreTranscriptSnapshot(nextSession.id, snapshot);
      writeNotificationSessionLocation(nextSession.id);
      return true;
    } catch (error: unknown) {
      if (!isCurrentSessionViewRequest(requestId)) return false;
      dispatchTranscript({ type: "failed", sessionId: nextSession.id });
      throw error;
    }
  }, [activateSession, beginSessionViewRequest, isCurrentSessionViewRequest, restoreTranscriptSnapshot]);

  const selectSession = useCallback(async (nextSession: SessionSummary) => {
    const context = runtimeRef.current;
    if (nextSession.id === context.activeSessionIdRef.current) return;
    context.onStatus("loading");
    context.onError(null);
    try {
      await loadSessionIntoView(nextSession);
    } catch (error: unknown) {
      context.onError(toErrorMessage(error));
      context.onStatus("error");
    }
  }, [loadSessionIntoView]);

  const openBrowserNotificationSession = useCallback(async (sessionId: string): Promise<void> => {
    const context = runtimeRef.current;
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
      activateSession(loaded.session);
      setSessions((current) => includeLinkedSession(current, loaded.session));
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
  }, [activateSession, beginSessionViewRequest, isCurrentSessionViewRequest, restoreTranscriptSnapshot]);

  const createAgent = useCallback(async () => {
    const context = runtimeRef.current;
    const sessionRequestId = beginSessionViewRequest();
    context.onStatus("creating-agent");
    context.onError(null);
    dispatchTranscript({ type: "prepare" });
    let nextSession: Session | null = null;
    try {
      nextSession = await createSession(sessionWorkspacePath(
        context.workspaceContextRef.current.storagePoolId,
        context.workspaceContextRef.current.currentPath || "."
      ));
      if (!isCurrentSessionViewRequest(sessionRequestId)) {
        await reloadSessions();
        return;
      }
      activateSession(nextSession);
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
  }, [activateSession, beginSessionViewRequest, isCurrentSessionViewRequest, reloadSessions, restoreTranscriptSnapshot]);

  const deleteActiveSession = useCallback(async () => {
    const context = runtimeRef.current;
    const sessionId = context.activeSessionIdRef.current;
    if (!sessionId) return;
    const viewRequestId = sessionViewRequestId.current;
    context.onStatus("loading");
    context.onError(null);
    try {
      await deleteSession(sessionId);
      const remainingSessions = await getSessions();
      const nextAgentSession = remainingSessions.find(isAgentSession);
      const nextSession = nextAgentSession ?? (await createSession("."));
      const nextSessions = nextAgentSession ? remainingSessions : await getSessions();
      if (!isCurrentSessionViewRequest(viewRequestId)) {
        await reloadSessions();
        return;
      }
      setSessions(nextSessions);
      setMessage("");
      if (!await loadSessionIntoView(nextSession)) return;
      setComposerPath(null);
      await context.refreshWorkQueues();
      if (context.activeSessionIdRef.current !== nextSession.id) return;
      context.onStatus("ready");
      context.onMobileView("chat");
    } catch (error: unknown) {
      context.onError(toErrorMessage(error));
      context.onStatus("error");
      void reloadSessions();
    }
  }, [isCurrentSessionViewRequest, loadSessionIntoView, reloadSessions, setComposerPath, setMessage]);

  useEffect(() => {
    let active = true;
    const context = runtimeRef.current;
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
          nextSessionList = includeLinkedSession(nextSessionList, linked.session);
          context.onOpenAgent();
        } catch {
          if (!active || !isCurrentSessionViewRequest(sessionRequestId)) return;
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
  }, [beginSessionViewRequest, isCurrentSessionViewRequest, restoreTranscriptSnapshot, setComposerPath]);

  useEffect(() => {
    if (!activeSessionId || sessionEventCursor?.sessionId !== activeSessionId) return;
    const context = runtimeRef.current;
    return subscribeAgentSession(sessionEventCursor, {
      activeSessionIdRef: context.activeSessionIdRef,
      statusRef: context.statusRef,
      onStatus: context.onStatus,
      onError: context.onError,
      onNotificationEvent: context.onNotificationEvent,
      onEvent: (event) => onEvent(activeSessionId, event),
      onReconnect: (nextSessions) => {
        setSessions(nextSessions);
        const hydratedSession = nextSessions.find((item) => item.id === activeSessionId);
        if (hydratedSession) {
          setSession(hydratedSession);
          restoreSessionJob(hydratedSession);
        } else {
          context.onStatus("ready");
        }
      }
    });
  }, [activeSessionId, onEvent, restoreSessionJob, sessionEventCursor]);

  return {
    sessions,
    initialSessionLoading,
    activeSessionId,
    activeSessionIdRef: options.activeSessionIdRef,
    session,
    transcript: transcriptState.messages,
    transcriptPhase: transcriptState.phase,
    transcriptRef,
    ...turn,
    reloadSessions,
    findSessionAndRefreshList,
    onSessionUpdate,
    selectSession,
    openBrowserNotificationSession,
    createAgent,
    deleteActiveSession
  };
}
