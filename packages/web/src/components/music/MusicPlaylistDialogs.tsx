import { appendNewItems } from "../media/media-pages.js";
import { Button as UiButton, Field, Notice } from "@cyberos/ui";
import type { MusicPage, MusicPlaylist, MusicTrack } from "@cyberos/shared";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toErrorMessage } from "../../lib/format.js";
import { musicRequest } from "../../lib/music-api.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { MusicDialog, MusicNameDialog } from "./MusicDialogs.js";
import { isStaleMusicCursor } from "./music-library.js";
import type { MusicLibrary } from "./useMusicLibrary.js";

export function usePlaylistDialogs() {
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [nameDialog, setNameDialog] = useState<"create" | "rename" | null>(
    null,
  );
  const [addTrack, setAddTrack] = useState<MusicTrack | null>(null);
  return { confirmDelete, setConfirmDelete, nameDialog, setNameDialog, addTrack, setAddTrack };
}

export function MusicPlaylistDialogs({
  dialogs: { confirmDelete, setConfirmDelete, nameDialog, setNameDialog, addTrack, setAddTrack },
  library: { busy, action, detail, setDetail, reload }
}: {
  dialogs: ReturnType<typeof usePlaylistDialogs>;
  library: MusicLibrary;
}) {
  const { t } = useTranslation();
  const [playlistChoices, setPlaylistChoices] = useState<MusicPlaylist[]>([]);
  const [playlistChoicesCursor, setPlaylistChoicesCursor] = useState<
    string | null
  >(null);
  const [playlistChoicesLoading, setPlaylistChoicesLoading] = useState(false);
  const [playlistChoicesError, setPlaylistChoicesError] = useState<
    string | null
  >(null);
  const [focusPlaylistChoiceSelect, setFocusPlaylistChoiceSelect] =
    useState(false);
  const [targetPlaylistId, setTargetPlaylistId] = useState("");
  const playlistChoicesRequestId = useRef(0);
  const playlistChoicesController = useRef<AbortController | null>(null);
  const playlistChoicesSession = useRef(0);
  const playlistChoiceSelect = useRef<HTMLButtonElement | null>(null);
  const playlistChoicesMore = useRef<HTMLButtonElement | null>(null);
  const playlistChoicesCreate = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (playlistChoicesLoading || !focusPlaylistChoiceSelect) return;
    setFocusPlaylistChoiceSelect(false);
    if (playlistChoiceSelect.current && !playlistChoiceSelect.current.disabled)
      playlistChoiceSelect.current.focus();
    else playlistChoicesCreate.current?.focus();
  }, [focusPlaylistChoiceSelect, playlistChoicesLoading]);
  useEffect(
    () => () => {
      playlistChoicesRequestId.current += 1;
      playlistChoicesController.current?.abort();
    },
    [],
  );
  const loadPlaylistChoices = async (cursor?: string) => {
    playlistChoicesController.current?.abort();
    const controller = new AbortController();
    playlistChoicesController.current = controller;
    const id = ++playlistChoicesRequestId.current;
    setPlaylistChoicesLoading(true);
    setPlaylistChoicesError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (cursor) params.set("cursor", cursor);
      const page = await musicRequest<MusicPage<MusicPlaylist>>(
        `/playlists?${params.toString()}`,
        "GET",
        undefined,
        controller.signal,
      );
      if (id !== playlistChoicesRequestId.current || controller.signal.aborted)
        return;
      if (
        !page.nextCursor &&
        document.activeElement === playlistChoicesMore.current
      )
        setFocusPlaylistChoiceSelect(true);
      setPlaylistChoices((current) => appendNewItems(cursor ? current : [], page.items));
      setPlaylistChoicesCursor(page.nextCursor);
      if (!cursor)
        setTargetPlaylistId((current) =>
          page.items.some((playlist) => playlist.id === current)
            ? current
            : (page.items[0]?.id ?? ""),
        );
    } catch (failure) {
      if (id !== playlistChoicesRequestId.current || controller.signal.aborted)
        return;
      if (cursor && isStaleMusicCursor(failure)) {
        // A changed catalogue invalidates continuation tokens. Refresh this
        // selector independently of the library view and any newer dialog.
        void loadPlaylistChoices();
      } else
        setPlaylistChoicesError(
          toErrorMessage(failure),
        );
    } finally {
      if (id === playlistChoicesRequestId.current)
        setPlaylistChoicesLoading(false);
    }
  };
  const closeAdd = () => {
    playlistChoicesSession.current += 1;
    playlistChoicesRequestId.current += 1;
    playlistChoicesController.current?.abort();
    setFocusPlaylistChoiceSelect(false);
    setPlaylistChoicesLoading(false);
    setAddTrack(null);
  };

  useEffect(() => {
    if (!addTrack) return;
    playlistChoicesSession.current += 1;
    setFocusPlaylistChoiceSelect(false);
    setPlaylistChoices([]);
    setPlaylistChoicesCursor(null);
    setTargetPlaylistId("");
    void loadPlaylistChoices();
  }, [addTrack]);

  return (
    <>
      {confirmDelete ? (
        <MusicDialog
          title={t("common.actions.delete")}
          onClose={() => setConfirmDelete(null)}
        >
          <p>
            {t("music.deletePlaylistConfirm")}
          </p>
          <footer>
            <UiButton variant="secondary"
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(null)} className="secondary-button"
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton variant="danger"
              type="button"
              disabled={busy}
              className="danger-button"
              onClick={() =>
                void action(async () => {
                  await musicRequest(`/playlists/${encodeURIComponent(confirmDelete)}`, "DELETE");
                  setDetail(null);
                  setConfirmDelete(null);
                })
              }
            >
              {t("common.actions.delete")}
            </UiButton>
          </footer>
        </MusicDialog>
      ) : null}
      {nameDialog ? (
        <MusicNameDialog
          title={t(
            nameDialog === "create" ? "music.newPlaylist" : "music.rename",
          )}
          initial={nameDialog === "rename" ? (detail?.title ?? "") : ""}
          onClose={() => setNameDialog(null)}
          onSubmit={async (name) => {
            if (nameDialog === "rename" && detail) {
              await musicRequest(
                `/playlists/${encodeURIComponent(detail.id)}`,
                "PATCH",
                { name },
              );
              setDetail({ ...detail, title: name });
            } else await musicRequest("/playlists", "POST", { name });
            reload();
          }}
        />
      ) : null}
      {addTrack ? (
        <MusicDialog title={t("music.addToPlaylist")} onClose={closeAdd}>
          <Field className="music-field" label={addTrack.title}>

            <CustomSelect
              triggerRef={playlistChoiceSelect}
              value={targetPlaylistId}
              disabled={!playlistChoices.length || busy}
              ariaBusy={playlistChoicesLoading}
              onChange={(selectedValue) => setTargetPlaylistId(selectedValue)}
              ariaLabel={addTrack.title}
              options={playlistChoices.map((playlist) => ({ value: playlist.id, label: playlist.name }))}
            />
          </Field>
          {playlistChoicesError ? (
            <Notice role="alert" className="music-error" tone="danger">
              {playlistChoicesError}
            </Notice>
          ) : null}
          {playlistChoicesLoading ||
          playlistChoicesCursor ||
          playlistChoicesError ? (
            <UiButton variant="plain"
              ref={playlistChoicesMore}
              type="button"
              aria-disabled={playlistChoicesLoading || busy}
              aria-busy={playlistChoicesLoading}
              onClick={() => {
                if (!playlistChoicesLoading && !busy)
                  void loadPlaylistChoices(playlistChoicesCursor ?? undefined);
              }} className="plain-button"
            >
              {playlistChoicesLoading
                ? t("common.states.loading")
                : playlistChoicesError
                  ? t("common.actions.refresh")
                  : t("music.loadMore")}
            </UiButton>
          ) : null}
          {!playlistChoicesLoading &&
          !playlistChoicesError &&
          !playlistChoices.length ? (
            <p>{t("music.createPlaylistFirst")}</p>
          ) : null}
          <footer>
            <UiButton variant="plain"
              ref={playlistChoicesCreate}
              type="button"
              disabled={busy}
              onClick={() => {
                closeAdd();
                setNameDialog("create");
              }} className="plain-button"
            >
              {t("music.newPlaylist")}
            </UiButton>
            <UiButton variant="primary"
              type="button"
              disabled={!targetPlaylistId || busy}
              className="primary-button"
              onClick={() => {
                const session = playlistChoicesSession.current;
                void action(async () => {
                  const result = await musicRequest<{ tracks: MusicTrack[] }>(
                    `/playlists/${encodeURIComponent(targetPlaylistId)}`,
                  );
                  await musicRequest(
                    `/playlists/${encodeURIComponent(targetPlaylistId)}`,
                    "PATCH",
                    {
                      trackIds: [
                        ...result.tracks.map((track) => track.id),
                        addTrack.id,
                      ],
                    },
                  );
                  if (session === playlistChoicesSession.current) closeAdd();
                });
              }}
            >
              {t("music.add")}
            </UiButton>
          </footer>
        </MusicDialog>
      ) : null}
    </>
  );
}
