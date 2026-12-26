/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 通知列表、未读数、已读操作和写入后的读取版本。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import type { BluetoothTransfer } from "./bluetooth-api.js";
import { fetchField, fetchJson, sharedRead } from "./http.js";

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

const readList = sharedRead<NotificationListResult>(fetchJson);
const readSummary = sharedRead<NotificationSummary>(fetchJson);
let revision = 0;

export function notificationRevision(): number {
  return revision;
}

export function invalidateNotificationReads(): void {
  revision += 1;
}

// Operations, Bluetooth transfers and alert incidents all contribute to the unread summary.
export async function notificationWrite<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  invalidateNotificationReads();
  return result;
}

export function getNotifications(limit = 100): Promise<NotificationListResult> {
  return readList(`/api/notifications?limit=${limit}`, revision);
}

export function getNotificationsSummary(): Promise<NotificationSummary> {
  return readSummary("/api/notifications/summary", revision);
}

export async function markNotificationRead(id: string): Promise<{
  notification: OperationNotification;
  unreadCount: number;
}> {
  return notificationWrite(fetchJson(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" }));
}

export async function markBluetoothTransferRead(id: string): Promise<{
  transfer: BluetoothTransfer;
  unreadCount: number;
}> {
  return notificationWrite(fetchJson(
    `/api/notifications/bluetooth/${encodeURIComponent(id)}/read`,
    { method: "PATCH" }
  ));
}

export async function markAllBluetoothTransfersRead(): Promise<number> {
  return notificationWrite(fetchField("/api/notifications/bluetooth/read-all", "updated", { method: "POST" }));
}

export async function markAllNotificationsRead(): Promise<number> {
  return notificationWrite(fetchField("/api/notifications/read-all", "updated", { method: "POST" }));
}
