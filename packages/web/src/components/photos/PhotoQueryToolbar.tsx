import { Button as UiButton, Input, InputGroup } from "@cyberos/ui";
import type { PhotoQuerySortField } from "@cyberos/shared";
import { CheckSquare, Download, FolderInput, List, Map, Search, Square, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CustomSelect, type CustomSelectOption } from "../common/CustomSelect.js";
import { PhotoSearchFilterMenu } from "../workspace/PhotoSearchFilterMenu.js";
import { PhotoRuntimeAlert } from "./PhotoRuntimeAlert.js";
import type { usePhotoLibrary } from "./usePhotoLibrary.js";
import type { usePhotoActions, usePhotoSelection } from "./usePhotoActions.js";

export function PhotoQueryToolbar({
  library: { status, workerHealth, photos, view, toolbar },
  selection: { selectedIds, clearSelection },
  actions: { selected, selectAllLoaded, downloadSelection, setPicker, setDeleteOpen },
  busy
}: {
  library: ReturnType<typeof usePhotoLibrary>;
  selection: ReturnType<typeof usePhotoSelection>;
  actions: ReturnType<typeof usePhotoActions>;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const {
    filters, searchText, setSearchText, submitSearch, semanticIndex, searchInfo, setView,
    effectiveSortField, sortDirection, updateSortField, reverseSortDirection,
    facets, metadataFields, applyFilters, total
  } = toolbar;
  return (
    <div className="photo-query-panel">
      {filters.text?.trim() && semanticIndex?.state !== "disabled" && (searchInfo || semanticIndex) ? <p className="photo-semantic-status" role="status">
        {searchInfo?.semanticState === "unavailable" ? t("workspace.photos.semanticUnavailable") : t("workspace.photos.semanticCoverage", { indexed: semanticIndex?.indexed ?? searchInfo?.indexed ?? 0, total: semanticIndex?.total ?? searchInfo?.total ?? 0 })}
      </p> : null}
      <div className="photo-query-toolbar">
        <form className="photo-search-field" role="search" onSubmit={submitSearch}><InputGroup leading={<UiButton iconOnly variant="ghost" type="submit" data-tooltip={t("workspace.photos.search")} aria-label={t("workspace.photos.search")}>
            <Search aria-hidden="true" size={15} />
          </UiButton>}>

          <Input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder={t("workspace.photos.searchPlaceholder")}
            aria-label={t("workspace.photos.searchPlaceholder")}
          />
        </InputGroup></form>
        <div className="photo-view-switch" role="tablist" aria-label={t("workspace.photos.views")}>
          <UiButton variant="ghost" type="button" role="tab" aria-selected={view === "timeline"} onClick={() => setView("timeline")} data-tooltip={t("workspace.photos.timelineView")}>
            <List aria-hidden="true" size={15} /><span>{t("workspace.photos.timelineView")}</span>
          </UiButton>
          <UiButton variant="ghost" type="button" role="tab" aria-selected={view === "map"} onClick={() => setView("map")} data-tooltip={t("workspace.photos.mapView")}>
            <Map aria-hidden="true" size={15} /><span>{t("workspace.photos.mapView")}</span>
          </UiButton>
        </div>
        <label className="photo-sort-field">
          <span>{t("workspace.photos.sort")}</span>
          <CustomSelect
            value={effectiveSortField}
            options={[
              ...(filters.text?.trim() ? [{ value: "relevance", label: t("workspace.photos.sortRelevance") }] : []),
              { value: "captured_at", label: t("workspace.photos.sortCaptured") },
              { value: "indexed_at", label: t("workspace.photos.sortIndexed") },
              { value: "name", label: t("workspace.photos.sortName") },
              { value: "size_bytes", label: t("workspace.photos.sortSize") },
              { value: "rating", label: t("workspace.photos.sortRating") },
              ...(filters.location?.kind === "near" ? [{ value: "distance", label: t("workspace.photos.sortDistance") }] : [])
            ] as CustomSelectOption<PhotoQuerySortField>[]}
            onChange={updateSortField}
            ariaLabel={t("workspace.photos.sort")}
            className="control-compact photo-sort-select"
          />
          <UiButton variant="ghost" type="button" onClick={reverseSortDirection} data-tooltip={t("workspace.photos.sortDirection")} aria-label={t("workspace.photos.sortDirection")}>
            {sortDirection === "asc" ? "↑" : "↓"}
          </UiButton>
        </label>
        <PhotoRuntimeAlert status={status} workerHealth={workerHealth} />
        <PhotoSearchFilterMenu
          filters={filters}
          facets={facets}
          metadataFields={metadataFields}
          onApply={applyFilters}
        />
        {photos.length ? (
          <UiButton iconOnly variant="ghost"
            type="button"
            className="photo-select-loaded"
            onClick={selectAllLoaded}
            aria-pressed={selectedIds.size === photos.length}
            data-tooltip={t("workspace.photos.selectLoaded")}
            aria-label={t("workspace.photos.selectLoaded")}
          >
            {selectedIds.size === photos.length ? <CheckSquare aria-hidden="true" size={15} /> : <Square aria-hidden="true" size={15} />}
          </UiButton>
        ) : null}
      </div>
      {selected.length ? (
        <div className="photo-selection-actions" aria-label={t("workspace.photos.selectionActions")}>
          <span>{t("workspace.photos.selected", { count: selected.length })}</span>
          <UiButton variant="ghost" type="button" onClick={() => void downloadSelection()} disabled={busy} data-tooltip={t("workspace.photos.downloadSelected")} aria-label={t("workspace.photos.downloadSelected")}>
            <Download aria-hidden="true" size={15} /><span>{t("workspace.photos.downloadSelected")}</span>
          </UiButton>
          <UiButton variant="ghost" type="button" onClick={() => setPicker("move")} disabled={busy} data-tooltip={t("workspace.photos.moveSelected")} aria-label={t("workspace.photos.moveSelected")}>
            <FolderInput aria-hidden="true" size={15} /><span>{t("workspace.photos.moveSelected")}</span>
          </UiButton>
          <UiButton variant="danger" className="is-danger" type="button" onClick={() => setDeleteOpen(true)} disabled={busy} data-tooltip={t("workspace.photos.deleteSelected")} aria-label={t("workspace.photos.deleteSelected")}>
            <Trash2 aria-hidden="true" size={15} /><span>{t("workspace.photos.deleteSelected")}</span>
          </UiButton>
          <UiButton iconOnly variant="ghost" type="button" onClick={clearSelection} data-tooltip={t("workspace.photos.clearSelection")} aria-label={t("workspace.photos.clearSelection")}>
            <X aria-hidden="true" size={15} />
          </UiButton>
        </div>
      ) : null}
      <div className="photo-query-summary"><span>{t("workspace.photos.resultCount", { count: total })}</span>{status?.metadataIndex?.pending ? <span>{t("workspace.photos.metadataProgress", { indexed: status.metadataIndex.indexed, total: status.metadataIndex.total })}</span> : null}</div>
    </div>
  );
}
