/**
 * [INPUT]: 存储摘要 API、错误和状态回调。
 * [OUTPUT]: 存储摘要加载状态、刷新动作和可用存储池派生列表。
 * [POS]: 应用级存储摘要运行时，隔离初始读取与工作区池选择。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSystemStorage, type StoragePool, type StorageSummary } from "../api.js";
import { toErrorMessage } from "./format.js";

export interface UseStorageSummaryRuntimeOptions {
  onError: (message: string | null) => void;
  onStatus: (status: "offline") => void;
}

export interface StorageSummaryRuntime {
  storageSummaryLoading: boolean;
  storagePoolOptions: StoragePool[];
  refreshStorageSummary: () => Promise<void>;
}

export function availableStoragePoolOptions(storageSummary: StorageSummary | null): StoragePool[] {
  return (storageSummary?.pools ?? [])
    .filter((pool) => pool.status !== "offline")
    .map((pool): StoragePool => ({
      id: pool.id,
      name: pool.id,
      mountpoint: pool.mountpoint,
      path: ".",
      filesystem: pool.filesystem,
      status: pool.status
    }));
}

export function useStorageSummaryRuntime({ onError, onStatus }: UseStorageSummaryRuntimeOptions): StorageSummaryRuntime {
  const [storageSummary, setStorageSummary] = useState<StorageSummary | null>(null);
  const [storageSummaryLoading, setStorageSummaryLoading] = useState(true);
  const callbacksRef = useRef({ onError, onStatus });
  callbacksRef.current = { onError, onStatus };

  const refreshStorageSummary = useCallback(async () => {
    try {
      setStorageSummary(await getSystemStorage());
    } catch (error: unknown) {
      onError(toErrorMessage(error));
    }
  }, [onError]);

  useEffect(() => {
    let active = true;
    getSystemStorage().then((storage) => {
      if (!active) return;
      setStorageSummary(storage);
      setStorageSummaryLoading(false);
    }).catch((error: unknown) => {
      if (!active) return;
      callbacksRef.current.onError(toErrorMessage(error));
      callbacksRef.current.onStatus("offline");
      setStorageSummaryLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const storagePoolOptions = useMemo(() => availableStoragePoolOptions(storageSummary), [storageSummary]);

  return {
    storageSummaryLoading,
    storagePoolOptions,
    refreshStorageSummary
  };
}
