/**
 * [INPUT]: 设备事件路径、事件名、状态解析函数和回调。
 * [OUTPUT]: Wi-Fi 和蓝牙共用的重连状态。
 * [POS]: 订阅设备状态并在卸载或切换回调时关闭连接。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useState } from "react";

export function useSystemStatus<T>(
  url: string, event: string, parse: (data: string) => T | null, onStatus: (status: T) => void
) {
  const [reconnecting, setReconnecting] = useState(false);
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const source = new EventSource(url);
    const connected = () => setReconnecting(false);
    const receive = (message: Event) => {
      const status = parse((message as MessageEvent<string>).data);
      if (status === null) return;
      connected();
      onStatus(status);
    };
    source.onopen = connected;
    source.onerror = () => setReconnecting(true);
    source.addEventListener(event, receive);
    return () => {
      source.removeEventListener(event, receive);
      source.onopen = source.onerror = null;
      source.close();
    };
  }, [url, event, parse, onStatus]);
  return reconnecting;
}
