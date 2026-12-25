/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 音频设置、服务状态、设备和语音会话。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import type { Session } from "./agent-api.js";
import { fetchField, fetchJson, jsonRequest } from "./http.js";

export type AudioSettings = Shared.PublicAudioSettings;
export type { AudioStatus, AudioServiceStatus, AudioDevice } from "@cyberos/shared";

export async function getAudioSettings(): Promise<AudioSettings> {
  return fetchField("/api/settings/audio", "settings");
}

export async function updateAudioSettings(input: Shared.AudioSettingsPatch): Promise<AudioSettings> {
  return fetchField("/api/settings/audio", "settings", jsonRequest("PATCH", input));
}

export function getAudioStatus(): Promise<Shared.AudioStatus> {
  return fetchJson("/api/audio/status");
}

export function getAudioDevices(): Promise<{ inputs: Shared.AudioDevice[]; outputs: Shared.AudioDevice[] }> {
  return fetchJson("/api/audio/devices");
}

export function testAudioService(): Promise<Shared.AudioServiceStatus> {
  return fetchJson("/api/audio/test/service", jsonRequest("POST", {}));
}

export function testAudioRecording(): Promise<{ armed: boolean }> {
  return fetchJson("/api/audio/test/recording", jsonRequest("POST", {}));
}

export function testAudioSpeech(): Promise<{ played: boolean }> {
  return fetchJson("/api/audio/test/speech", jsonRequest("POST", {}));
}

export function stopAudioSpeech(): Promise<{ stopped: boolean }> {
  return fetchJson("/api/audio/stop", jsonRequest("POST", {}));
}

export function resetAudioContext(): Promise<{ session: Session }> {
  return fetchJson("/api/audio/session/reset", jsonRequest("POST", {}));
}
