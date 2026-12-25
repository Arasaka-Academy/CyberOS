/**
 * [INPUT]: 当前视频预览、VOD 状态、播放器命令 API 和应用通知回调。
 * [OUTPUT]: 播放器动作、音乐接管状态及播放器错误状态。
 * [POS]: VOD 播放器动作领域边界，保持 WorkspacePane 的动作契约稳定。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import {
  sendVodPlayerCommand,
  type FileMeta,
  type VodPlayerCommand,
  type VodPlayerStatus
} from "../api.js";
import { getMusicPlayer } from "./music-api.js";
import { toErrorMessage } from "./format.js";
import { acceptVodPlayerStatus } from "./vod-player-status.js";

const VOD_PLAYER_ERROR_CODES = new Set<NonNullable<VodPlayerStatus["errorCode"]>>([
  "VOD_PLAYER_DISABLED",
  "VOD_PLAYER_UNAVAILABLE",
  "MPV_UNAVAILABLE",
  "DRM_UNAVAILABLE",
  "AUDIO_UNAVAILABLE",
  "PERMISSION_DENIED",
  "STORAGE_UNAVAILABLE",
  "SOURCE_CHANGED",
  "UNSUPPORTED_MEDIA",
  "PLAYBACK_FAILED",
  "COMMAND_TIMEOUT",
  "SESSION_CONFLICT",
  "INVALID_COMMAND",
  "INVALID_PATH",
  "PROTOCOL_ERROR",
  "INTERNAL"
]);

export interface VodPlayerErrorContext {
  storagePoolId: string;
  selectedFilePath: string | null;
  previewFileName: string | null;
}

export function vodPlayerErrorCode(error: unknown): NonNullable<VodPlayerStatus["errorCode"]> {
  const candidate = typeof error === "object" && error !== null && "code" in error
    ? (error as { code?: unknown }).code
    : null;
  return typeof candidate === "string" && VOD_PLAYER_ERROR_CODES.has(candidate as NonNullable<VodPlayerStatus["errorCode"]>)
    ? candidate as NonNullable<VodPlayerStatus["errorCode"]>
    : "INTERNAL";
}

export function createVodPlayerErrorStatus(
  current: VodPlayerStatus | null,
  error: unknown,
  context: VodPlayerErrorContext,
  updatedAt = new Date().toISOString()
): VodPlayerStatus {
  const message = toErrorMessage(error);
  return {
    state: "error",
    sessionId: current?.sessionId ?? null,
    serviceInstanceId: "client-error",
    revision: 0,
    storagePoolId: context.storagePoolId || current?.storagePoolId || null,
    relativePath: context.selectedFilePath || current?.relativePath || null,
    fileName: context.previewFileName || current?.fileName || context.selectedFilePath?.split("/").pop() || null,
    mediaFileId: current?.mediaFileId ?? null,
    videoOutput: current?.videoOutput ?? "drm",
    positionSeconds: current?.positionSeconds ?? 0,
    durationSeconds: current?.durationSeconds ?? null,
    volume: current?.volume ?? 100,
    retryCount: current?.retryCount ?? 0,
    nextRetryAt: null,
    audioDeviceId: current?.audioDeviceId ?? null,
    effectiveAudioDeviceId: current?.effectiveAudioDeviceId ?? null,
    audioFallbackReason: current?.audioFallbackReason ?? null,
    audioTracks: current?.audioTracks ?? [],
    subtitleTracks: current?.subtitleTracks ?? [],
    selectedAudioTrackId: current?.selectedAudioTrackId ?? null,
    selectedSubtitleTrackId: current?.selectedSubtitleTrackId ?? null,
    capabilities: current?.capabilities ?? {
      mpvAvailable: false,
      drmAvailable: false,
      audioAvailable: false,
      hardwareDecode: "unknown",
      error: message
    },
    error: message,
    errorCode: vodPlayerErrorCode(error),
    updatedAt: current?.updatedAt ?? updatedAt
  };
}

export interface UseVodPlayerActionsOptions {
  selectedStoragePoolId: string;
  selectedFilePath: string | null;
  previewMeta: FileMeta | null;
  vodPlayerStatus: VodPlayerStatus | null;
  setVodPlayerStatus: Dispatch<SetStateAction<VodPlayerStatus | null>>;
  setError: (message: string | null) => void;
}

export interface VodPlayerActionsState {
  videoTakeover: string | null;
  setVideoTakeover: Dispatch<SetStateAction<string | null>>;
  vodPlayerBusy: boolean;
  playSelectedOnVodPlayer: (expectedSessionId?: string) => Promise<void>;
  issueVodPlayerCommand: (command: Exclude<VodPlayerCommand, { type: "play" }>) => void;
  retryVodPlayback: () => void;
}

export function useVodPlayerActions({
  selectedStoragePoolId,
  selectedFilePath,
  previewMeta,
  vodPlayerStatus,
  setVodPlayerStatus,
  setError
}: UseVodPlayerActionsOptions): VodPlayerActionsState {
  const [videoTakeover, setVideoTakeover] = useState<string | null>(null);
  const [vodPlayerBusy, setVodPlayerBusy] = useState(false);

  const reportVodPlayerError = useCallback((error: unknown) => {
    const message = toErrorMessage(error);
    setVodPlayerStatus((current) => createVodPlayerErrorStatus(current, error, {
      storagePoolId: selectedStoragePoolId,
      selectedFilePath,
      previewFileName: previewMeta?.name ?? null
    }));
    setError(message);
  }, [previewMeta?.name, selectedFilePath, selectedStoragePoolId, setError, setVodPlayerStatus]);

  const playSelectedOnVodPlayer = useCallback(async (expectedSessionId?: string) => {
    if (!selectedStoragePoolId || !selectedFilePath || previewMeta?.previewKind !== "video") return;
    setVodPlayerBusy(true);
    try {
      const next = await sendVodPlayerCommand({
        type: "play",
        storagePoolId: selectedStoragePoolId,
        path: selectedFilePath,
        ...(expectedSessionId ? { expectedSessionId } : {})
      });
      setVideoTakeover(null);
      setVodPlayerStatus((current) => acceptVodPlayerStatus(current, next));
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && "statusCode" in error && error.statusCode === 409) {
        const player = await getMusicPlayer().catch(() => null);
        if (player?.owner === "music" && player.sessionId) {
          setVideoTakeover(player.sessionId);
          return;
        }
      }
      setVideoTakeover(null);
      reportVodPlayerError(error);
    } finally {
      setVodPlayerBusy(false);
    }
  }, [previewMeta?.previewKind, reportVodPlayerError, selectedFilePath, selectedStoragePoolId, setVodPlayerStatus]);

  const issueVodPlayerCommand = useCallback((command: Exclude<VodPlayerCommand, { type: "play" }>) => {
    setVodPlayerBusy(true);
    void sendVodPlayerCommand(command)
      .then((next) => setVodPlayerStatus((current) => acceptVodPlayerStatus(current, next)))
      .catch((error: unknown) => reportVodPlayerError(error))
      .finally(() => setVodPlayerBusy(false));
  }, [reportVodPlayerError, setVodPlayerStatus]);

  const retryVodPlayback = useCallback(() => {
    if (vodPlayerStatus?.sessionId) {
      issueVodPlayerCommand({ type: "retry", sessionId: vodPlayerStatus.sessionId });
    } else {
      void playSelectedOnVodPlayer();
    }
  }, [issueVodPlayerCommand, playSelectedOnVodPlayer, vodPlayerStatus?.sessionId]);

  return {
    videoTakeover,
    setVideoTakeover,
    vodPlayerBusy,
    playSelectedOnVodPlayer,
    issueVodPlayerCommand,
    retryVodPlayback
  };
}
