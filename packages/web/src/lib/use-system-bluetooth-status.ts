import { useSystemStatus } from "./use-system-status.js";
import type { BluetoothStatus } from "../api.js";
import { parseSystemBluetoothStatus } from "./system-bluetooth.js";

export function useSystemBluetoothStatus(onStatus: (status: BluetoothStatus) => void): boolean {
  return useSystemStatus("/api/system/bluetooth/events", "system.bluetooth.status", parseSystemBluetoothStatus, onStatus);
}
