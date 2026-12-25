import { Checkbox } from "@cyberos/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CustomSelect } from "../common/CustomSelect.js";
import { SearchFilterPopover } from "../common/SearchFilterPopover.js";
import { MediaSearchField } from "../media/MediaLibraryControls.js";
import { DEFAULT_FILTERS } from "./music-library.js";
import { MusicMetadataFilters } from "./MusicMetadataFilters.js";
import type { MusicLibrary } from "./useMusicLibrary.js";

export function MusicLibraryFilters({
  model: { query, setQuery, submitSearch, filters, applyFilters, library, sources }
}: { model: MusicLibrary }) {
  const { t } = useTranslation();
  const [draftFilters, setDraftFilters] = useState(filters);
  return (
    <div className="library-search-toolbar">
      <MediaSearchField label={t("music.searchPlaceholder")} value={query} onChange={setQuery} onSubmit={submitSearch} />
      <SearchFilterPopover
        label={t("music.filters")}
        active={Boolean(filters.sourceId || filters.year || filters.genre || filters.favorite || filters.sort !== "added")}
        onOpen={() => setDraftFilters(filters)}
        onApply={() => applyFilters(draftFilters)}
        onReset={() => applyFilters(DEFAULT_FILTERS)}
      >
        <div className="workspace-search-field">
          <span>{t("music.source")}</span>
          <CustomSelect
            value={draftFilters.sourceId}
            ariaLabel={t("music.source")}
            options={[
              { value: "", label: t("music.allSources") },
              ...sources.map((source) => ({ value: source.id, label: source.name })),
            ]}
            onChange={(sourceId) => setDraftFilters((current) => ({ ...current, sourceId }))}
          />
        </div>
        <MusicMetadataFilters
          sourceId={draftFilters.sourceId}
          revision={library?.revision}
          year={draftFilters.year}
          genre={draftFilters.genre}
          onYearChange={(year) => setDraftFilters((current) => ({ ...current, year }))}
          onGenreChange={(genre) => setDraftFilters((current) => ({ ...current, genre }))}
        />
        <div className="workspace-search-field">
          <span>{t("music.sort")}</span>
          <CustomSelect
            value={draftFilters.sort}
            ariaLabel={t("music.sort")}
            options={[
              { value: "added", label: t("music.sortAdded") },
              { value: "name", label: t("music.sortName") },
              { value: "year", label: t("music.sortYear") },
            ]}
            onChange={(sort) => setDraftFilters((current) => ({ ...current, sort }))}
          />
        </div>
        <label className="workspace-search-filter-check">
          <Checkbox
            checked={draftFilters.favorite}
            onChange={(event) => setDraftFilters((current) => ({ ...current, favorite: event.target.checked }))}
          />
          <span>{t("music.onlyFavorites")}</span>
        </label>
      </SearchFilterPopover>
    </div>
  );
}
