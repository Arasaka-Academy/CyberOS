import { Button as UiButton, Field, Input } from "@cyberos/ui";
import type { MediaMatchCandidate, VideoTitleDetail } from "@cyberos/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { mediaRequest, saveCollection } from "../../lib/video-api.js";
import { CustomSelect } from "../common/CustomSelect.js";
import type { VideoLibrary } from "./useVideoLibrary.js";
import type { VideoDetail } from "./useVideoDetail.js";

export function VideoLibraryManagement({
  library: { busy, act, collections }, detail, updateDetail
}: {
  library: VideoLibrary;
  detail: VideoTitleDetail;
  updateDetail: VideoDetail["updateDetail"];
}) {
  const { t } = useTranslation();
  const [matching, setMatching] = useState(false);
  const [candidates, setCandidates] = useState<MediaMatchCandidate[]>([]);
  return (
    <div className="video-management">
      <Field label={t("video.addCollection")}>

        <CustomSelect
          value={""}
          disabled={busy}
          onChange={(selectedValue) => {
            const c = collections.find(
              (c) => c.id === selectedValue,
            );
            if (c)
              void act(() =>
                saveCollection(c.id, {
                  titleIds: [...new Set([...c.titleIds, detail.id])],
                }),
              );
          }}
          ariaLabel={t("video.addCollection")}
          options={[{ value: "", label: t("video.choose") }, ...(collections
            .filter((c) => c.kind === "manual").map((c) => ({ value: c.id, label: `${c.name}${c.titleIds.includes(detail.id) ? " ✓" : ""}` })))]}
        />
      </Field>
      {collections
        .filter(
          (c) =>
            c.kind === "manual" && c.titleIds.includes(detail.id),
        )
        .map((c) => (
          <UiButton variant="plain"
            key={c.id}
            disabled={busy}
            onClick={() =>
              void act(() =>
                saveCollection(c.id, {
                  titleIds: c.titleIds.filter(
                    (id) => id !== detail.id,
                  ),
                }),
              )
            } className="plain-button"
          >
            {t("video.removeCollection")} · {c.name}
          </UiButton>
        ))}
      <UiButton variant="plain" onClick={() => setMatching((v) => !v)} className="plain-button">
        {t("video.correctMatch")}
      </UiButton>
      {matching ? (
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = String(
                new FormData(e.currentTarget).get("query") ?? "",
              );
              void act(async () =>
                setCandidates(
                  (
                    await mediaRequest<{
                      candidates: MediaMatchCandidate[];
                    }>(
                      `media/titles/${encodeURIComponent(detail.id)}/match-candidates?query=${encodeURIComponent(q)}`,
                    )
                  ).candidates,
                ),
              );
            }}
          >
            <Input
              name="query"
              defaultValue={detail.title}
              aria-label={t("video.search")}
            />
            <UiButton variant="plain" disabled={busy} className="plain-button">{t("video.search")}</UiButton>
          </form>
          {candidates.map((c) => (
            <UiButton variant="plain"
              key={c.tmdbId}
              disabled={busy}
              onClick={() =>
                updateDetail(() => mediaRequest(
                    `media/titles/${encodeURIComponent(detail.id)}/match`,
                    "PUT",
                    { tmdbId: c.tmdbId },
                  ))
              } className="plain-button"
            >
              {c.title} · {c.year}
            </UiButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}
