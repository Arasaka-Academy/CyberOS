/**
 * [INPUT]: 页面刷新回调、文档可见性和网络事件。
 * [OUTPUT]: 应用恢复可见或重新在线时的统一同步监听器。
 * [POS]: 应用壳层生命周期协调边界，避免业务运行时重复注册全局监听。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { onPageResume } from "./page-resume.js";
import { useEffect, useRef } from "react";

export interface AppLifecycleSyncCallbacks {
  refreshWorkQueues: () => Promise<void>;
  reloadSessions: () => Promise<boolean>;
  refreshNotifications: () => Promise<void>;
  onError: (message: string) => void;
  toErrorMessage: (error: unknown) => string;
}

export function useAppLifecycleSync({
  refreshWorkQueues,
  reloadSessions,
  refreshNotifications,
  onError,
  toErrorMessage
}: AppLifecycleSyncCallbacks): void {
  const callbacksRef = useRef({ refreshWorkQueues, reloadSessions, refreshNotifications, onError, toErrorMessage });
  callbacksRef.current = { refreshWorkQueues, reloadSessions, refreshNotifications, onError, toErrorMessage };

  useEffect(() => onPageResume(() => {
    const callbacks = callbacksRef.current;
    void Promise.all([
      callbacks.refreshWorkQueues(),
      callbacks.reloadSessions(),
      callbacks.refreshNotifications()
    ]).catch((error: unknown) => callbacks.onError(callbacks.toErrorMessage(error)));
  }), []);
}
