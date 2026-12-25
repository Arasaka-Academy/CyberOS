/**
 * [INPUT]: 存储池、搜索草稿与筛选回调。
 * [OUTPUT]: 文件导航栏的存储池和搜索控件。
 * [POS]: 筛选菜单和存储池下拉的局部交互。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, Field, Input, InputGroup } from "@cyberos/ui";
import { Check, ChevronDown, HardDrive, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { IndexSearchCategory } from "../../api.js";
import { defaultWorkspaceSearchOptions, hasWorkspaceSearchFilters, type WorkspaceSearchOptions } from "../../lib/workspace-search.js";
import { CustomSelect, type CustomSelectOption } from "../common/CustomSelect.js";
import { DatePicker } from "../common/DatePicker.js";
import { usePopoverBack } from "../common/ModalPortal.js";
import { SkeletonBlock } from "./ManagementSkeleton.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

export interface FileStoragePoolOption {
  id: string;
  name: string;
  path: string;
  filesystem: string | null;
  status: "ready" | "warning" | "offline" | "unknown";
}

type ControlsProps = Pick<WorkspacePaneProps,
  "storagePools" | "selectedStoragePoolId" | "storageSummaryLoading" | "onSelectStoragePool" |
  "searchQuery" | "searchOptions" | "onSubmitSearch" | "onSearchQueryChange" |
  "onSearchOptionsChange" | "onApplySearchFilters"
>;

export function WorkspaceFileControls({ controls, hasStoragePool }: { controls: ControlsProps; hasStoragePool: boolean }) {
  const { t } = useTranslation();
  const {
    storagePools, selectedStoragePoolId, storageSummaryLoading, onSelectStoragePool,
    searchQuery, searchOptions, onSubmitSearch, onSearchQueryChange, onSearchOptionsChange, onApplySearchFilters
  } = controls;
  return (
    <>
      <div className="storage-pool-control">
        <label htmlFor="storage-pool-switcher">{t("workspace.storagePoolLabel")}</label>
        {storageSummaryLoading ? (
          <SkeletonBlock className="files-skeleton-select" />
        ) : (
          <StoragePoolSwitcher
            pools={storagePools}
            selectedPoolId={selectedStoragePoolId}
            onSelect={onSelectStoragePool}
          />
        )}
      </div>

      <div className="workspace-search-controls">
        <form className="search" onSubmit={onSubmitSearch}>
          <InputGroup leading={<Search aria-hidden="true" size={17} />}>
            <Input
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
              placeholder={t("workspace.searchPlaceholder")}
              aria-label={t("workspace.searchAria")}
              disabled={!hasStoragePool}
              maxLength={256}
            />
          </InputGroup>
        </form>
        <SearchFilterMenu
          options={searchOptions}
          disabled={!hasStoragePool}
          onChange={onSearchOptionsChange}
          onApply={onApplySearchFilters}
        />
      </div>
    </>
  );
}

const SEARCH_FILE_TYPES: IndexSearchCategory[] = ["text", "document", "spreadsheet", "presentation", "pdf", "other"];
const SEARCH_SORT_FIELDS: WorkspaceSearchOptions["sort"]["field"][] = ["relevance", "name", "mtime", "size"];

function SearchFilterMenu({ options, disabled, onChange, onApply }: {
  options: WorkspaceSearchOptions;
  disabled: boolean;
  onChange: (options: WorkspaceSearchOptions) => void;
  onApply: (options?: WorkspaceSearchOptions) => void;
}) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  usePopoverBack(open, () => { setOpen(false); triggerRef.current?.focus(); });
  const active = hasWorkspaceSearchFilters(options);
  const fileTypeOptions: CustomSelectOption<WorkspaceSearchOptions["fileType"]>[] = [
    { value: "", label: t("workspace.search.allFileTypes") },
    ...SEARCH_FILE_TYPES.map((fileType) => ({
      value: fileType,
      label: t(`workspace.search.fileTypes.${fileType}`)
    }))
  ];
  const sortFieldOptions: CustomSelectOption<WorkspaceSearchOptions["sort"]["field"]>[] = SEARCH_SORT_FIELDS.map((field) => ({
    value: field,
    label: t(`workspace.search.sortFields.${field}`)
  }));
  const sortDirectionOptions: CustomSelectOption<WorkspaceSearchOptions["sort"]["direction"]>[] = [
    { value: "desc", label: t("workspace.search.directions.desc") },
    { value: "asc", label: t("workspace.search.directions.asc") }
  ];

  useMenuDismiss(open, containerRef, setOpen, triggerRef);

  return (
    <div ref={containerRef} className="workspace-search-filter">
      <UiButton iconOnly variant="ghost"
        ref={triggerRef}
        type="button"
        className={`workspace-search-filter-trigger${active ? " is-active" : ""}`}
        aria-label={active ? t("workspace.search.filtersActive") : t("workspace.search.filters")}
        data-tooltip={t("workspace.search.filters")}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
      >
        <SlidersHorizontal aria-hidden="true" size={16} />
      </UiButton>
      {open ? (
        <div className="workspace-search-filter-menu" role="dialog" aria-label={t("workspace.search.filters")}>
          <Field className="workspace-search-field" label={t("workspace.search.fileType")} htmlFor="workspace-search-file-type">

            <CustomSelect
              id="workspace-search-file-type"
              value={options.fileType}
              options={fileTypeOptions}
              onChange={(fileType) => onChange({ ...options, fileType })}
              ariaLabel={t("workspace.search.fileType")}
            />
          </Field>
          <div className="workspace-search-field-grid">
            <Field className="workspace-search-field" label={t("workspace.search.modifiedFrom")}><DatePicker value={options.modifiedFrom} onChange={(modifiedFrom) => onChange({ ...options, modifiedFrom })} /></Field>
            <Field className="workspace-search-field" label={t("workspace.search.modifiedTo")}><DatePicker value={options.modifiedTo} onChange={(modifiedTo) => onChange({ ...options, modifiedTo })} /></Field>
            <Field className="workspace-search-field" label={t("workspace.search.sizeMin")}><Input type="number" min="0" value={options.sizeMin} onChange={(event) => onChange({ ...options, sizeMin: event.target.value })} /></Field>
            <Field className="workspace-search-field" label={t("workspace.search.sizeMax")}><Input type="number" min="0" value={options.sizeMax} onChange={(event) => onChange({ ...options, sizeMax: event.target.value })} /></Field>
            <Field className="workspace-search-field" label={t("workspace.search.sortField")} htmlFor="workspace-search-sort-field">

              <CustomSelect
                id="workspace-search-sort-field"
                value={options.sort.field}
                options={sortFieldOptions}
                onChange={(field) => onChange({ ...options, sort: { ...options.sort, field } })}
                ariaLabel={t("workspace.search.sortField")}
              />
            </Field>
            <Field className="workspace-search-field" label={t("workspace.search.sortDirection")} htmlFor="workspace-search-sort-direction">

              <CustomSelect
                id="workspace-search-sort-direction"
                value={options.sort.direction}
                options={sortDirectionOptions}
                onChange={(direction) => onChange({ ...options, sort: { ...options.sort, direction } })}
                ariaLabel={t("workspace.search.sortDirection")}
              />
            </Field>
          </div>
          <div className="workspace-search-filter-actions">
            <UiButton variant="secondary" type="button" className="secondary-button" onClick={() => { const reset = defaultWorkspaceSearchOptions(); onChange(reset); onApply(reset); setOpen(false); }}>{t("workspace.search.reset")}</UiButton>
            <UiButton variant="primary" type="button" className="primary-button" onClick={() => { onApply(); setOpen(false); }}>{t("workspace.search.apply")}</UiButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StoragePoolSwitcher({
  pools,
  selectedPoolId,
  onSelect
}: {
  pools: FileStoragePoolOption[];
  selectedPoolId: string;
  onSelect: (poolId: string) => void;
}) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const selectedPool = pools.find((pool) => pool.id === selectedPoolId);
  usePopoverBack(open, () => {
    setOpen(false);
    containerRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  });

  useMenuDismiss(open, containerRef, setOpen);

  return (
    <div ref={containerRef} className={`storage-pool-switcher${open ? " is-open" : ""}`}>
      <UiButton variant="ghost"
        id="storage-pool-switcher"
        className="storage-pool-switcher-trigger"
        type="button"
        aria-label={`${t("workspace.storagePoolLabel")}: ${selectedPool?.name ?? t("workspace.storagePoolPlaceholder")}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? "storage-pool-menu" : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="storage-pool-switcher-icon" data-state={selectedPool?.status ?? "unknown"}>
          <HardDrive aria-hidden="true" size={16} />
        </span>
        <span className="storage-pool-switcher-copy">
          <strong>{selectedPool?.name ?? t("workspace.storagePoolPlaceholder")}</strong>
        </span>
        <ChevronDown aria-hidden="true" size={15} />
      </UiButton>

      {open ? (
        <div id="storage-pool-menu" className="storage-pool-menu" role="menu" aria-labelledby="storage-pool-switcher">
          <div className="storage-pool-menu-heading">{t("workspace.storagePoolLabel")}</div>
          {pools.map((pool) => {
            const selected = pool.id === selectedPoolId;
            return (
              <UiButton variant="ghost"
                key={pool.id}
                className={`storage-pool-menu-option${selected ? " is-selected" : ""}`}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onSelect(pool.id);
                  setOpen(false);
                }}
              >
                <span className="storage-pool-status" data-state={pool.status} aria-hidden="true" />
                <span className="storage-pool-menu-copy">
                  <strong>{pool.name}</strong>
                </span>
                {selected ? <Check aria-hidden="true" size={15} /> : null}
              </UiButton>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function useMenuDismiss(
  open: boolean,
  container: RefObject<HTMLDivElement | null>,
  setOpen: (open: boolean) => void,
  focusOnEscape?: RefObject<HTMLButtonElement | null>
) {
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      focusOnEscape?.current?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, container, setOpen, focusOnEscape]);
}
