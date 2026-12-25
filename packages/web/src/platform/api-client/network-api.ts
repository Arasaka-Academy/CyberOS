/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 网络状态、以太网事务、Wi-Fi 和系统代理。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchField, jsonRequest } from "./http.js";

export type { SystemProxySettingsRecord as SystemProxySettings, SystemProxyProtocol } from "@cyberos/shared";
export type NetworkSummary = Shared.SystemNetworkSummary;
export type NetworkTrafficSummary = Shared.SystemNetworkTrafficSummary;
export type WifiStatus = Shared.SystemWifiStatus;
export type EthernetStatus = Shared.SystemEthernetStatus;
export type EthernetApplyTransaction = Shared.SystemEthernetApplyTransaction;
export type {
  SystemWifiConnectInput,
  SystemWifiHotspotActionInput,
  SystemWifiHotspotUpdateInput,
  SystemWifiOperationResult,
  SystemWifiProfileUpdateInput,
  SystemWifiRadioInput,
  SystemWifiScanInput,
  SystemWifiScanResult
} from "@cyberos/shared";

export async function getSystemNetwork(): Promise<NetworkSummary> {
  return fetchField("/api/system/network", "network");
}

export async function getSystemNetworkTraffic(): Promise<NetworkTrafficSummary> {
  return fetchField("/api/system/network/traffic", "traffic");
}

export async function getSystemEthernet(): Promise<EthernetStatus> {
  return fetchField("/api/system/network/ethernet", "ethernet");
}

export async function saveSystemEthernet(deviceId: string, input: Shared.SystemEthernetUpdateInput): Promise<EthernetStatus> {
  return fetchField(
    `/api/system/network/ethernet/${encodeURIComponent(deviceId)}`,
    "ethernet",
    jsonRequest("PUT", input)
  );
}

export async function applySystemEthernet(confirmed: boolean): Promise<EthernetApplyTransaction> {
  return ethernetTransaction("/api/system/network/ethernet/apply", { confirmed });
}

export async function confirmSystemEthernet(transactionId: string): Promise<EthernetApplyTransaction> {
  return ethernetTransaction(`/api/system/network/ethernet/apply/${encodeURIComponent(transactionId)}/confirm`);
}

export async function rollbackSystemEthernet(transactionId: string): Promise<EthernetApplyTransaction> {
  return ethernetTransaction(`/api/system/network/ethernet/apply/${encodeURIComponent(transactionId)}/rollback`);
}

async function ethernetTransaction(url: string, input?: unknown): Promise<EthernetApplyTransaction> {
  return fetchField(url, "transaction", input === undefined ? { method: "POST" } : jsonRequest("POST", input));
}

export async function scanSystemWifi(input: Shared.SystemWifiScanInput): Promise<Shared.SystemWifiScanResult> {
  return fetchField("/api/system/network/wifi/scan", "scan", jsonRequest("POST", input));
}

export async function connectSystemWifi(input: Shared.SystemWifiConnectInput): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/connect", "POST", input);
}

export async function disconnectSystemWifi(device: string, confirmed: boolean): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/disconnect", "POST", { device, confirmed });
}

export async function setSystemWifiRadio(input: Shared.SystemWifiRadioInput): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/radio", "PUT", input);
}

export async function updateSystemWifiProfile(
  profileId: string,
  input: Shared.SystemWifiProfileUpdateInput
): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation(`/api/system/network/wifi/profiles/${encodeURIComponent(profileId)}`, "PATCH", input);
}

export async function deleteSystemWifiProfile(profileId: string, confirmed: boolean): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation(`/api/system/network/wifi/profiles/${encodeURIComponent(profileId)}`, "DELETE", { confirmed });
}

export async function updateSystemWifiHotspot(input: Shared.SystemWifiHotspotUpdateInput): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/hotspot", "PUT", input);
}

export async function startSystemWifiHotspot(input: Shared.SystemWifiHotspotActionInput): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/hotspot/start", "POST", input);
}

export async function stopSystemWifiHotspot(input: Shared.SystemWifiHotspotActionInput): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/hotspot/stop", "POST", input);
}

export async function deleteSystemWifiHotspot(input: Shared.SystemWifiHotspotActionInput): Promise<Shared.SystemWifiOperationResult> {
  return wifiMutation("/api/system/network/wifi/hotspot", "DELETE", input);
}

async function wifiMutation(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  input: unknown
): Promise<Shared.SystemWifiOperationResult> {
  return fetchField(url, "result", jsonRequest(method, input));
}

export async function getSystemProxySettings(): Promise<Shared.SystemProxySettingsRecord> {
  return fetchField("/api/settings/proxy", "settings");
}

export async function updateSystemProxySettings(
  input: Omit<Shared.SystemProxySettingsRecord, "updatedAt">
): Promise<Shared.SystemProxySettingsRecord> {
  return fetchField("/api/settings/proxy", "settings", jsonRequest("PATCH", input));
}
