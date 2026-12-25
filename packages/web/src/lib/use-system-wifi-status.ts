import { useSystemStatus } from "./use-system-status.js";
import type { WifiStatus } from "../api.js";
import { parseSystemWifiStatus } from "./system-wifi.js";

export function useSystemWifiStatus(onStatus: (status: WifiStatus) => void): boolean {
  return useSystemStatus("/api/system/network/wifi/events", "system.wifi.status", parseSystemWifiStatus, onStatus);
}
