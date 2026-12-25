/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 通知列表、未读数和已读操作。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import type { BluetoothTransfer } from "./bluetooth-api.js";
import { fetchField, fetchJson } from "./http.js";

export type OperationNotification = Shared.OperationNotificationRecord;

export interface NotificationListResult {
  notifications: OperationNotification[];
  unreadCount: number;
  bluetoothTransfers: BluetoothTransfer[];
  bluetoothUnreadCount: number;
}

export interface NotificationSummary {
  unreadCount: number;
  operations: number;
  alerts: number;
  bluetoothTransfers: number;
}

export async function getNotifications(limit = 100): Promise<NotificationListResult> {
  return fetchJson(`/api/notifications?limit=${limit}`);
}

export async function getNotificationsSummary(): Promise<NotificationSummary> {
  return fetchJson("/api/notifications/summary");
}

export async function markNotificationRead(id: string): Promise<{
  notification: OperationNotification;
  unreadCount: number;
}> {
  return fetchJson(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
}

export async function markBluetoothTransferRead(id: string): Promise<{
  transfer: BluetoothTransfer;
  unreadCount: number;
}> {
  return fetchJson(
    `/api/notifications/bluetooth/${encodeURIComponent(id)}/read`,
    { method: "PATCH" }
  );
}

export async function markAllBluetoothTransfersRead(): Promise<number> {
  return fetchField("/api/notifications/bluetooth/read-all", "updated", { method: "POST" });
}

export async function markAllNotificationsRead(): Promise<number> {
  return fetchField("/api/notifications/read-all", "updated", { method: "POST" });
}
