/**
 * [INPUT]: 文件区可见性和播放器状态查询器。
 * [OUTPUT]: 当前播放器状态及状态更新入口。
 * [POS]: 工作区播放器观察边界，按播放状态控制轮询频率。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { getVodPlayerStatus, type VodPlayerStatus } from "../api.js";
import { acceptVodPlayerStatus } from "./vod-player-status.js";

interface UseVodPlayerPollingOptions {
  visible: boolean;
}

export function vodPlayerPollingInterval(state: VodPlayerStatus["state"]): number {
  return state === "starting" || state === "playing" || state === "paused" || state === "recovering"
    ? 1_000
    : 5_000;
}

export interface VodPlayerPollingState {
  vodPlayerStatus: VodPlayerStatus | null;
  setVodPlayerStatus: Dispatch<SetStateAction<VodPlayerStatus | null>>;
}

export function useVodPlayerPolling({ visible }: UseVodPlayerPollingOptions): VodPlayerPollingState {
  const [vodPlayerStatus, setVodPlayerStatus] = useState<VodPlayerStatus | null>(null);

  useEffect(() => {
    if (!visible) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const nextStatus = await getVodPlayerStatus();
        if (!active) return;
        setVodPlayerStatus((current) => acceptVodPlayerStatus(current, nextStatus));
        timer = setTimeout(poll, vodPlayerPollingInterval(nextStatus.state));
      } catch {
        if (active) timer = setTimeout(poll, 5_000);
      }
    };

    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [visible]);

  return { vodPlayerStatus, setVodPlayerStatus };
}
