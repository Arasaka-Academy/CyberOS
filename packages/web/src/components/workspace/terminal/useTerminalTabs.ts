/**
 * [INPUT]: 面板激活状态、终端标签 API 与终端视图反馈。
 * [OUTPUT]: 标签列表、会话挂载集合与互斥操作。
 * [POS]: 终端标签生命周期，连接与剪贴板仍由工作台和会话视图管理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toErrorMessage } from "../../../lib/format.js";
import { shouldInitializeTerminalTabs } from "../../../lib/terminal-tabs.js";
import {
  activateTerminalTab,
  createTerminalTab,
  deleteTerminalTab,
  getTerminalTabs,
  initializeTerminalTabs,
  renameTerminalTab,
  restartTerminalTab,
  type TerminalTab,
  type TerminalTabState
} from "../../../api.js";
import type { TerminalViewState } from "../../../lib/terminal-workbench.js";

export function useTerminalTabs(active: boolean) {
  const { t } = useTranslation();
  const requestVersionRef = useRef(0);
  const actionVersionRef = useRef(0);
  const [tabState, setTabState] = useState<TerminalTabState | null>(null);
  const [loading, setLoading] = useState(false);
  const [settled, setSettled] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [visitedTabIds, setVisitedTabIds] = useState<Set<string>>(() => new Set());
  const [viewStates, setViewStates] = useState<Record<string, TerminalViewState>>({});
  const [connectionVersions, setConnectionVersions] = useState<Record<string, number>>({});
  const [renameCandidate, setRenameCandidate] = useState<TerminalTab | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [closeCandidate, setCloseCandidate] = useState<TerminalTab | null>(null);

  const applyState = useCallback((nextState: TerminalTabState) => {
    setTabState(nextState);
    if (nextState.activeTabId) {
      setVisitedTabIds((current) => addToSet(current, nextState.activeTabId!));
    }
  }, []);

  const refreshTabs = useCallback(async (showLoading: boolean) => {
    const requestVersion = ++requestVersionRef.current;
    if (showLoading) {
      setLoading(true);
    }
    try {
      let nextState = await getTerminalTabs();
      if (requestVersion !== requestVersionRef.current) return;
      if (shouldInitializeTerminalTabs(nextState)) {
        nextState = await initializeTerminalTabs();
      }
      if (requestVersion === requestVersionRef.current) {
        applyState(nextState);
        setLoadError(null);
        setSettled(true);
      }
    } catch (error) {
      if (requestVersion === requestVersionRef.current) {
        setLoadError(toErrorMessage(error));
        setSettled(true);
      }
    } finally {
      if (requestVersion === requestVersionRef.current) {
        setLoading(false);
      }
    }
  }, [applyState]);

  useEffect(() => () => {
    requestVersionRef.current += 1;
    actionVersionRef.current += 1;
  }, []);

  useEffect(() => {
    if (!active) return;
    void refreshTabs(true);
    const handleFocus = () => { void refreshTabs(false); };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [active, refreshTabs]);

  const updateViewState = useCallback((tabId: string, nextState: TerminalViewState) => {
    setViewStates((current) => {
      const previous = current[tabId];
      if (previous?.status === nextState.status && previous.diagnostic === nextState.diagnostic
        && previous.cols === nextState.cols && previous.rows === nextState.rows
        && previous.hasSelection === nextState.hasSelection && previous.connectionId === nextState.connectionId) {
        return current;
      }
      return { ...current, [tabId]: nextState };
    });
  }, []);

  async function runAction(
    name: string,
    request: () => Promise<TerminalTabState>,
    onSuccess?: () => void,
    rollback?: TerminalTabState
  ) {
    if (pendingAction) return;
    const version = ++actionVersionRef.current;
    setActionError(null);
    setPendingAction(name);
    try {
      const next = await request();
      if (version !== actionVersionRef.current) return;
      requestVersionRef.current += 1;
      setLoading(false);
      applyState(next);
      onSuccess?.();
    } catch (error) {
      if (version !== actionVersionRef.current) return;
      if (rollback) setTabState(rollback);
      const message = toErrorMessage(error);
      setActionError(name === "create" && message === "Terminal session limit reached"
        ? t("workspace.terminal.limitReached", { count: tabState?.maxSessions ?? 32 })
        : message);
    } finally {
      if (version === actionVersionRef.current) setPendingAction(null);
    }
  }

  function selectTab(tabId: string) {
    if (!tabState || tabState.activeTabId === tabId || pendingAction) return;
    applyState({ ...tabState, activeTabId: tabId });
    return runAction(`activate:${tabId}`, () => activateTerminalTab(tabId), undefined, tabState);
  }

  function openRenameDialog(tab: TerminalTab) {
    setRenameCandidate(tab);
    setRenameValue(tab.customTitle ?? "");
    setActionError(null);
  }

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renameCandidate) return;
    return runAction("rename", () => renameTerminalTab(renameCandidate.id, renameValue.trim() || null),
      () => setRenameCandidate(null));
  }

  function closeTab() {
    if (!closeCandidate) return;
    const { id } = closeCandidate;
    return runAction("close", () => deleteTerminalTab(id), () => {
      setVisitedTabIds(current => removeFromSet(current, id));
      setViewStates(current => omitKey(current, id));
      setConnectionVersions(current => omitKey(current, id));
      setCloseCandidate(null);
    });
  }

  function reconnect(tabId: string) {
    setConnectionVersions((current) => ({ ...current, [tabId]: (current[tabId] ?? 0) + 1 }));
    updateViewState(tabId, { status: "connecting", diagnostic: null });
  }

  const initialLoading = !settled;
  const tabs = initialLoading ? [] : tabState?.tabs ?? [];
  const activeTab = tabs.find((tab) => tab.id === tabState?.activeTabId) ?? null;
  const activeViewState = activeTab
    ? viewStates[activeTab.id] ?? { status: "connecting" as const, diagnostic: null }
    : null;
  const atLocalLimit = Boolean(tabState && tabs.length >= tabState.maxSessions);
  const visibleTabs = tabs.filter((tab) => visitedTabIds.has(tab.id));

  return {
    tabState, initialLoading, loading, currentLoadError: loadError, tabs, activeTab, activeViewState,
    atLocalLimit, visibleTabs, pendingAction, actionError, setActionError, connectionVersions,
    renameCandidate, setRenameCandidate, renameValue, setRenameValue, closeCandidate, setCloseCandidate,
    selectTab, refreshTabs, updateViewState, openRenameDialog, submitRename, closeTab, reconnect,
    createTab: () => runAction("create", createTerminalTab),
    restartTab: (id: string) => runAction("restart", () => restartTerminalTab(id), () => reconnect(id))
  };
}

function addToSet(current: Set<string>, value: string): Set<string> {
  if (current.has(value)) {
    return current;
  }
  const next = new Set(current);
  next.add(value);
  return next;
}

function removeFromSet(current: Set<string>, value: string): Set<string> {
  const next = new Set(current);
  next.delete(value);
  return next;
}

function omitKey<T>(current: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...next } = current;
  return next;
}
