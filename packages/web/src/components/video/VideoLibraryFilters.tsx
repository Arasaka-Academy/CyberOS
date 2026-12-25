import { Button as UiButton, Checkbox, Input } from "@cyberos/ui";
import type { VideoFilterOptions, VideoQuery } from "@cyberos/shared";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getVideoFilterOptions } from "../../lib/video-api.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { SearchFilterPopover } from "../common/SearchFilterPopover.js";
import { MediaSearchField } from "../media/MediaLibraryControls.js";
import { DEFAULT_FILTERS, videoQueryWithFilters, type VideoFilters } from "./video-library.js";
import type { VideoLibrary } from "./useVideoLibrary.js";

export function VideoLibraryFilters({
  tv, onSearch, library: { version, sources, query, setQuery }
}: {
  tv: boolean;
  onSearch: (() => void) | undefined;
  library: VideoLibrary;
}) {
  const { t } = useTranslation();
  const [draftFilters, setDraftFilters] = useState<VideoFilters>(DEFAULT_FILTERS);
  const [filterOptions, setFilterOptions] = useState<VideoFilterOptions>({ years: [], genres: [] });
  const [filterState, setFilterState] = useState<"loading" | "ready" | "error">("loading");
  const [filterRetry, setFilterRetry] = useState(0);
  useEffect(() => {
    if (!tv) return;
    let live = true;
    setFilterState("loading");
    void getVideoFilterOptions().then(options => {
      if (live) { setFilterOptions(options); setFilterState("ready"); }
    }).catch(() => { if (live) setFilterState("error"); });
    return () => { live = false; };
  }, [tv, version, filterRetry]);

  return (
    <div className="library-search-toolbar" data-tv-region="filters">
      {tv ? (
        <UiButton variant="ghost" type="button" className="plain-button tv-library-search" data-tv-focusable onClick={onSearch}>
          <Search size={22} aria-hidden="true" />{t("video.search")}
        </UiButton>
      ) : (
        <MediaSearchField
          tvFocusable label={t("video.search")} value={query.query ?? ""}
          onChange={(value) => setQuery((current) => ({ ...current, query: value }))}
        />
      )}
      <SearchFilterPopover
        label={t("video.filter")}
        active={Boolean(query.sourceId || query.year || query.genre || query.favorite || query.watched !== undefined || (query.sort && query.sort !== "title"))}
        onOpen={() => setDraftFilters({
          sourceId: query.sourceId,
          year: query.year,
          genre: query.genre,
          sort: query.sort ?? "title",
          favorite: query.favorite,
          watched: query.watched,
        })}
        onApply={() => setQuery((current) => videoQueryWithFilters(current, draftFilters))}
        onReset={() => setQuery((current) => videoQueryWithFilters(current, DEFAULT_FILTERS))}
      >
        <div className="workspace-search-field">
          <span>{t("video.source")}</span>
          <CustomSelect
            value={draftFilters.sourceId ?? ""}
            ariaLabel={t("video.source")}
            options={[
              { value: "", label: t("video.all") },
              ...sources.map((source) => ({ value: source.id, label: source.name })),
            ]}
            onChange={(sourceId) => setDraftFilters((current) => ({ ...current, sourceId: sourceId || undefined }))}
          />
        </div>
        <div className="workspace-search-field-grid">
          <div className="workspace-search-field">
            <span>{t("video.year")}</span>
            {tv ? <CustomSelect
              ariaLabel={t("video.year")}
              value={String(draftFilters.year ?? "")}
              disabled={filterState !== "ready"}
              options={[{ value: "", label: t("video.all") }, ...filterOptions.years.map(year => ({ value: String(year), label: String(year) }))]}
              onChange={year => setDraftFilters(current => ({ ...current, year: year ? Number(year) : undefined }))}
            /> : <Input
              aria-label={t("video.year")}
              data-tv-focusable
              type="number"
              min="1"
              max="9999"
              value={draftFilters.year ?? ""}
              onChange={(event) => setDraftFilters((current) => ({
                ...current,
                year: event.target.value ? Number(event.target.value) : undefined,
              }))}
            />}
          </div>
          <div className="workspace-search-field">
            <span>{t("video.genre")}</span>
            {tv ? <CustomSelect
              ariaLabel={t("video.genre")}
              value={draftFilters.genre ?? ""}
              disabled={filterState !== "ready"}
              options={[{ value: "", label: t("video.all") }, ...filterOptions.genres.map(genre => ({ value: genre, label: genre }))]}
              onChange={genre => setDraftFilters(current => ({ ...current, genre: genre || undefined }))}
            /> : <Input
              aria-label={t("video.genre")}
              data-tv-focusable
              value={draftFilters.genre ?? ""}
              onChange={(event) => setDraftFilters((current) => ({ ...current, genre: event.target.value || undefined }))}
            />}
          </div>
          {tv && filterState !== "ready" ? <div className="video-filter-status" role={filterState === "error" ? "alert" : "status"}>
            {t(filterState === "error" ? "tv.filtersFailed" : "tv.loadingFilters")}
            {filterState === "error" ? <UiButton variant="plain" onClick={() => setFilterRetry(v => v + 1)} className="plain-button">{t("tv.retry")}</UiButton> : null}
          </div> : null}
          <div className="workspace-search-field">
            <span>{t("video.sort")}</span>
            <CustomSelect<NonNullable<VideoQuery["sort"]>>
              value={draftFilters.sort ?? "title"}
              ariaLabel={t("video.sort")}
              options={(["title", "year", "added", "rating", "recent"] as const).map((sort) => ({
                value: sort,
                label: t(`video.sort_${sort}`),
              }))}
              onChange={(sort) => setDraftFilters((current) => ({ ...current, sort }))}
            />
          </div>
          <div className="workspace-search-field">
            <span>{t("video.watched")}</span>
            <CustomSelect
              value={draftFilters.watched === undefined ? "" : String(draftFilters.watched)}
              ariaLabel={t("video.watched")}
              options={[
                { value: "", label: t("video.all") },
                { value: "true", label: t("video.watched") },
                { value: "false", label: t("video.unwatched") },
              ]}
              onChange={(watched) => setDraftFilters((current) => ({
                ...current,
                watched: watched ? watched === "true" : undefined,
              }))}
            />
          </div>
        </div>
        <label className="workspace-search-filter-check">
          <Checkbox
            data-tv-focusable

            checked={draftFilters.favorite ?? false}
            onChange={(event) => setDraftFilters((current) => ({ ...current, favorite: event.target.checked || undefined }))}
          />
          <span>{t("video.favorites")}</span>
        </label>
      </SearchFilterPopover>
    </div>
  );
}
