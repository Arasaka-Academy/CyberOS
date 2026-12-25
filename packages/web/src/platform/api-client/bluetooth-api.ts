/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 蓝牙适配器、设备配对和文件传输。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchField, fetchJson, jsonRequest } from "./http.js";

export type BluetoothStatus = Shared.BluetoothStatus;
export type BluetoothAudioDevice = Shared.BluetoothAudioDevice;
export type BluetoothInboxStatus = Shared.BluetoothInboxStatus;
export type BluetoothSettings = Shared.BluetoothSettingsRecord;
export type BluetoothTransfer = Shared.BluetoothTransferRecord;
export type BluetoothTransferServiceHealth = Shared.BluetoothTransferServiceHealth;

export interface BluetoothSettingsResponse {
  settings: BluetoothSettings;
  audioDevices: BluetoothAudioDevice[];
  inboxStatus: BluetoothInboxStatus;
}

export interface BluetoothTransfersResponse {
  transfers: BluetoothTransfer[];
  health: BluetoothTransferServiceHealth;
}

export async function getSystemBluetooth(): Promise<BluetoothStatus> {
  return fetchField("/api/system/bluetooth", "bluetooth");
}

export async function getBluetoothSettings(): Promise<BluetoothSettingsResponse> {
  return fetchJson("/api/system/bluetooth/settings");
}

export async function saveBluetoothSettings(
  patch: Partial<Omit<BluetoothSettings, "updatedAt">>
): Promise<{ settings: BluetoothSettings; inboxStatus: BluetoothInboxStatus }> {
  return fetchJson(
    "/api/system/bluetooth/settings",
    jsonRequest("PATCH", patch)
  );
}

export async function getBluetoothTransfers(): Promise<BluetoothTransfersResponse> {
  return fetchJson("/api/system/bluetooth/transfers");
}

export async function createBluetoothTransfers(input: {
  adapterId: string;
  address: string;
  storagePoolId: string;
  paths: string[];
}): Promise<BluetoothTransfer[]> {
  return fetchField("/api/system/bluetooth/transfers", "transfers", jsonRequest("POST", input));
}

export async function cancelBluetoothTransfer(id: string): Promise<BluetoothTransfer> {
  return fetchField(`/api/system/bluetooth/transfers/${encodeURIComponent(id)}/cancel`, "transfer", { method: "POST" });
}

export function setBluetoothAdapterPower(input: Shared.BluetoothAdapterInput & { powered: boolean }) {
  return bluetoothMutation("/api/system/bluetooth/adapter/power", "PUT", input);
}

export function setDefaultBluetoothAdapter(input: Shared.BluetoothAdapterInput) {
  return bluetoothMutation("/api/system/bluetooth/default-adapter", "PUT", input);
}

export function startBluetoothScan(input: Shared.BluetoothAdapterInput) {
  return bluetoothMutation("/api/system/bluetooth/scan/start", "POST", input);
}

export function stopBluetoothScan(input: Shared.BluetoothAdapterInput) {
  return bluetoothMutation("/api/system/bluetooth/scan/stop", "POST", input);
}

export function pairBluetoothDevice(input: Shared.BluetoothDeviceInput) {
  return bluetoothMutation("/api/system/bluetooth/devices/pair", "POST", input);
}

export function cancelBluetoothPairing(input: Shared.BluetoothDeviceInput) {
  return bluetoothMutation("/api/system/bluetooth/devices/cancel-pairing", "POST", input);
}

export function respondBluetoothPairing(input: Shared.BluetoothPairingChallengeInput & { accept: boolean }) {
  return bluetoothMutation("/api/system/bluetooth/pairing/respond", "POST", input);
}

export function setBluetoothDeviceTrust(input: Shared.BluetoothDeviceInput & { trusted: boolean }) {
  return bluetoothMutation("/api/system/bluetooth/devices/trust", "PUT", input);
}

export function connectBluetoothDevice(input: Shared.BluetoothDeviceInput) {
  return bluetoothMutation("/api/system/bluetooth/devices/connect", "POST", input);
}

export function disconnectBluetoothDevice(input: Shared.BluetoothDeviceInput) {
  return bluetoothMutation("/api/system/bluetooth/devices/disconnect", "POST", input);
}

export function unpairBluetoothDevice(input: Shared.BluetoothDeviceInput) {
  return bluetoothMutation("/api/system/bluetooth/devices/unpair", "POST", input);
}

async function bluetoothMutation(url: string, method: "POST" | "PUT", input: unknown): Promise<Shared.BluetoothOperationResult> {
  return fetchField(url, "result", jsonRequest(method, input));
}
