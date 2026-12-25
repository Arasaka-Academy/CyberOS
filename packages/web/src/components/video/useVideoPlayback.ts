import type { MediaFileRecord, VideoTitleDetail } from "@cyberos/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { mediaRequest } from "../../lib/video-api.js";
import { usePlayback } from "../playback/PlaybackProvider.js";
import type { VideoLibrary } from "./useVideoLibrary.js";

export function videoStartPosition(progress: { completed: boolean; positionSeconds: number } | undefined) {
  return progress?.completed ? 0 : (progress?.positionSeconds ?? 0);
}

export function matchesTakeoverSession(
  current: { serviceInstanceId: string; sessionId: string | null } | null,
  confirmation: { instance: string; sessionId: string }
) {
  return current?.serviceInstanceId === confirmation.instance && current.sessionId === confirmation.sessionId;
}

export function useVideoPlayback(detail: VideoTitleDetail | null, act: VideoLibrary["act"]) {
  const { t } = useTranslation();
  const playback = usePlayback();
  const [pending, setPending] = useState<{
    file: MediaFileRecord;
    instance: string;
    sessionId: string;
  } | null>(null);
  const startNas = async (
    file: MediaFileRecord,
    confirmation?: typeof pending,
  ) => {
    const position = videoStartPosition(detail?.fileProgress[file.id]);
    if (confirmation && !matchesTakeoverSession(playback.nas, confirmation)) {
      throw new Error(t("playback.stale"));
    }
    await mediaRequest(
      `media/files/${encodeURIComponent(file.id)}/play`,
      "POST",
      {
        startPositionSeconds: position,
        ...(confirmation
          ? {
              expectedSessionId: confirmation.sessionId,
              serviceInstanceId: confirmation.instance,
              playbackSessionId: confirmation.sessionId,
            }
          : {
              serviceInstanceId: playback.nas?.serviceInstanceId,
              playbackSessionId: playback.nas?.sessionId,
            }),
      },
    );
    playback.setTarget("nas");
    await playback.refresh();
    setPending(null);
  };
  const play = (file: MediaFileRecord, nas: boolean) => {
    if (!nas) {
      void act(() =>
        playback.playBrowser(file.id, detail?.title ?? file.name, {
          startPositionSeconds: videoStartPosition(detail?.fileProgress[file.id]),
        }),
      );
      return;
    }
    if (playback.nas?.owner === "music" && playback.nas.sessionId) {
      setPending({
        file,
        instance: playback.nas.serviceInstanceId,
        sessionId: playback.nas.sessionId,
      });
      return;
    }
    void act(() => startNas(file));
  };

  const confirm = () => {
    if (!pending) return;
    void act(async () => {
      try {
        await startNas(pending.file, pending);
      } finally {
        setPending(null);
      }
    });
  };

  return { play, pending, confirm, cancel: () => setPending(null) };
}
