/**
 * [INPUT]: 依赖通知、蓝牙传输和监控告警 API。
 * [OUTPUT]: 提供通知中心状态、轮询、用户操作和过期响应隔离。
 * [POS]: 通知领域状态边界，供 AppShell 与通知中心复用。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  acknowledgeMonitoringAlertIncident,
  getMonitoringAlertIncidents,
  getNotifications,
  getNotificationsSummary,
  markAllBluetoothTransfersRead,
  markAllNotificationsRead,
  markBluetoothTransferRead,
  markNotificationRead,
  notificationRevision,
  readAllMonitoringAlertIncidents,
  readMonitoringAlertIncident,
  type BluetoothTransfer,
  type MonitoringAlertIncident,
  type NotificationListResult,
  type OperationNotification
} from "../api.js";
import { toErrorMessage } from "./format.js";

export interface NotificationCenterState {
  notifications: OperationNotification[];
  bluetoothTransfers: BluetoothTransfer[];
  alertIncidents: MonitoringAlertIncident[];
  operationUnreadCount: number;
  bluetoothUnreadCount: number;
  alertUnreadCount: number;
  notificationUnreadCount: number;
  notificationsLoading: boolean;
  refreshNotifications: (showError?: boolean) => Promise<void>;
  applyNotificationList: (result: NotificationListResult) => void;
  readNotification: (id: string) => Promise<void>;
  readAllNotifications: () => Promise<void>;
  readBluetoothTransfer: (id: string) => Promise<void>;
  readAllBluetoothTransfers: () => Promise<void>;
  readAlertIncident: (id: string) => Promise<void>;
  readAllAlertIncidents: () => Promise<void>;
  acknowledgeAlertIncident: (id: string) => Promise<void>;
}

interface UseNotificationCenterOptions {
  onError: (message: string) => void;
  pollIntervalMs?: number;
}

export function useNotificationCenter({ onError, pollIntervalMs = 30_000 }: UseNotificationCenterOptions): NotificationCenterState {
  const [notifications, setNotifications] = useState<OperationNotification[]>([]);
  const [bluetoothTransfers, setBluetoothTransfers] = useState<BluetoothTransfer[]>([]);
  const [alertIncidents, setAlertIncidents] = useState<MonitoringAlertIncident[]>([]);
  const [operationUnreadCount, setOperationUnreadCount] = useState(0);
  const [bluetoothUnreadCount, setBluetoothUnreadCount] = useState(0);
  const [alertUnreadCount, setAlertUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const latestRefresh = useRef(0);

  const applyNotificationList = useCallback((result: NotificationListResult) => {
    setNotifications(result.notifications);
    setBluetoothTransfers(result.bluetoothTransfers);
    setOperationUnreadCount(result.unreadCount);
    setBluetoothUnreadCount(result.bluetoothUnreadCount);
    setNotificationsLoading(false);
  }, []);

  const refreshNotifications = useCallback(async (showError = false) => {
    const request = ++latestRefresh.current;
    let revision = notificationRevision();
    try {
      while (request === latestRefresh.current) {
        const [result, incidents, summary] = await Promise.all([
          getNotifications(),
          getMonitoringAlertIncidents(undefined, true),
          getNotificationsSummary()
        ]);
        if (request !== latestRefresh.current) return;
        // A single-item write updates only its own tab. Recover the other tabs too.
        if (revision !== notificationRevision()) {
          revision = notificationRevision();
          continue;
        }
        applyNotificationList(result);
        setAlertIncidents(incidents);
        setOperationUnreadCount(summary.operations);
        setBluetoothUnreadCount(summary.bluetoothTransfers);
        setAlertUnreadCount(summary.alerts);
        return;
      }
    } catch (error) {
      if (showError && request === latestRefresh.current && revision === notificationRevision()) onError(toErrorMessage(error));
    } finally {
      if (request === latestRefresh.current) setNotificationsLoading(false);
    }
  }, [applyNotificationList, onError]);

  useEffect(() => {
    void refreshNotifications();
    const timer = window.setInterval(() => void refreshNotifications(), pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [pollIntervalMs, refreshNotifications]);

  const readNotification = useCallback(async (id: string) => {
    try {
      const result = await markNotificationRead(id);
      setNotifications(current => current.map(item => item.id === id ? result.notification : item));
      setOperationUnreadCount(result.unreadCount);
    } catch (error) {
      onError(toErrorMessage(error));
    }
  }, [onError]);

  const readAlertIncident = useCallback(async (id: string) => {
    try {
      const incident = await readMonitoringAlertIncident(id);
      setAlertIncidents(current => current.map(item => item.id === id ? incident : item));
      const revision = notificationRevision();
      const summary = await getNotificationsSummary();
      if (revision !== notificationRevision()) return;
      setOperationUnreadCount(summary.operations);
      setBluetoothUnreadCount(summary.bluetoothTransfers);
      setAlertUnreadCount(summary.alerts);
    } catch (error) {
      onError(toErrorMessage(error));
    }
  }, [onError]);

  const acknowledgeAlertIncident = useCallback(async (id: string) => {
    try {
      const incident = await acknowledgeMonitoringAlertIncident(id);
      setAlertIncidents(current => current.map(item => item.id === id ? incident : item));
    } catch (error) {
      onError(toErrorMessage(error));
    }
  }, [onError]);

  const readAllAlertIncidents = useCallback(async () => {
    try {
      await readAllMonitoringAlertIncidents();
      await refreshNotifications(true);
    } catch (error) {
      onError(toErrorMessage(error));
      void refreshNotifications();
    }
  }, [onError, refreshNotifications]);

  const readAllNotifications = useCallback(async () => {
    try {
      await markAllNotificationsRead();
      await refreshNotifications(true);
    } catch (error) {
      onError(toErrorMessage(error));
    }
  }, [refreshNotifications]);

  const readBluetoothTransfer = useCallback(async (id: string) => {
    try {
      const result = await markBluetoothTransferRead(id);
      setBluetoothTransfers(current => current.map(item => item.id === id ? result.transfer : item));
      setBluetoothUnreadCount(result.unreadCount);
    } catch (error) {
      onError(toErrorMessage(error));
    }
  }, [onError]);

  const readAllBluetoothTransfers = useCallback(async () => {
    try {
      await markAllBluetoothTransfersRead();
      await refreshNotifications(true);
    } catch (error) {
      onError(toErrorMessage(error));
    }
  }, [refreshNotifications]);

  return {
    notifications,
    bluetoothTransfers,
    alertIncidents,
    operationUnreadCount,
    bluetoothUnreadCount,
    alertUnreadCount,
    notificationUnreadCount: operationUnreadCount + bluetoothUnreadCount + alertUnreadCount,
    notificationsLoading,
    refreshNotifications,
    applyNotificationList,
    readNotification,
    readAllNotifications,
    readBluetoothTransfer,
    readAllBluetoothTransfers,
    readAlertIncident,
    readAllAlertIncidents,
    acknowledgeAlertIncident
  };
}
