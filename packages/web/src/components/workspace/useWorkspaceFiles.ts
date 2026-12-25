/**
 * [INPUT]: 当前工作区状态和布局。
 * [OUTPUT]: 常驻文件列表交互、文件操作及上传下载状态。
 * [POS]: 面板切换时保留排序和传输，按路径与搜索条件清理选择。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { FileEntry } from "../../api.js";
import { sortEntries, type FileSortState } from "../../lib/file-listing-sort.js";
import { reconcileFileSelection, updateFileSelection } from "../../lib/file-selection.js";
import { useAppScroll, useMobileBack } from "../../mobile/MobileNavigation.js";
import { useFileActionDialogs } from "./useFileActionDialogs.js";
import { useFileTransfers } from "./useFileTransfers.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

export type WorkspaceFiles = ReturnType<typeof useWorkspaceFiles>;

export function useWorkspaceFiles(props: WorkspacePaneProps, compactLayout: boolean) {
  const {
    active, activePanel, selectedStoragePoolId, storagePools, currentPath, entries, fileListingLoading,
    selectedFilePath, searchQuery, searchOptions, searchResults, searchNextCursor,
    onLoadMoreSearchResults, onGoUp, onOpenEntry, onClosePreview
  } = props;
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [selectionAnchorPath, setSelectionAnchorPath] = useState<string | null>(null);
  const [desktopMultiSelect, setDesktopMultiSelect] = useState(false);
  const [rowActionMenu, setRowActionMenu] = useState<{ entry: FileEntry; top: number; right: number } | null>(null);
  const [mobileSelecting, setMobileSelecting] = useState(false);
  const [fileSort, setFileSort] = useState<FileSortState>({ key: "name", direction: "asc" });
  const fileListRef = useRef<HTMLDivElement | null>(null);
  const rowActionMenuRef = useRef<HTMLDivElement | null>(null);
  const rowActionTriggerRef = useRef<HTMLButtonElement | null>(null);
  const previewScopeRef = useRef(`${selectedStoragePoolId}\0${currentPath}`);
  const selectedStoragePool = storagePools.find((pool) => pool.id === selectedStoragePoolId);
  const hasStoragePool = Boolean(selectedStoragePool);
  const sortedEntries = useMemo(
    () => searchResults ? entries : sortEntries(entries, fileSort),
    [entries, fileSort, searchResults]
  );
  const selectablePaths = useMemo(
    () => sortedEntries.filter((entry) => entry.isSafe).map((entry) => entry.path),
    [sortedEntries]
  );
  const selectedEntries = useMemo(
    () => sortedEntries.filter((entry) => selectedPaths.has(entry.path)),
    [selectedPaths, sortedEntries]
  );

  const transfers = useFileTransfers(props, hasStoragePool);
  const actions = useFileActionDialogs(props, {
    selectedStoragePool, selectedEntries, clearBatchSelection, rowActionMenu, rowActionTriggerRef
  });
  const { operationSubmitting } = actions;

  useAppScroll(fileListRef, `files:${selectedStoragePoolId}:${currentPath}:${searchQuery}`, {
    ready: !fileListingLoading && activePanel === "files" && active,
    canLoadMore: Boolean(searchNextCursor),
    loadMore: onLoadMoreSearchResults
  });
  useMobileBack(() => {
    if (!rowActionMenu) return false;
    closeRowActionMenu(true);
    return true;
  }, 40);
  useMobileBack(() => {
    if (!mobileSelecting) return false;
    setMobileSelecting(false);
    clearBatchSelection();
    return true;
  }, 20);
  useMobileBack(() => {
    if (activePanel !== "files" || !selectedStoragePoolId || currentPath === (selectedStoragePool?.path ?? ".")) return false;
    onGoUp();
    return true;
  }, 5);

  useEffect(() => {
    const media = window.matchMedia("(hover: hover) and (pointer: fine)");
    const syncMultiSelect = () => setDesktopMultiSelect(media.matches);
    syncMultiSelect();
    media.addEventListener("change", syncMultiSelect);
    return () => media.removeEventListener("change", syncMultiSelect);
  }, []);

  function clearFileInteraction() {
    clearBatchSelection();
    setRowActionMenu(null);
  }

  useEffect(clearFileInteraction, [activePanel, currentPath, searchOptions, searchQuery, selectedStoragePoolId]);

  useLayoutEffect(() => {
    const list = fileListRef.current;
    if (!list) return;
    list.scrollTop = 0;
    if (document.activeElement === list) {
      list.querySelector<HTMLElement>('.file-list-entries .file-row[tabindex="0"]')?.focus({ preventScroll: true });
    }
  }, [currentPath, selectedStoragePoolId]);

  useEffect(() => {
    const nextScope = `${selectedStoragePoolId}\0${currentPath}`;
    if (previewScopeRef.current !== nextScope) {
      previewScopeRef.current = nextScope;
      onClosePreview();
    }
  }, [currentPath, onClosePreview, selectedStoragePoolId]);

  useEffect(() => {
    const availablePaths = new Set(entries.map((entry) => entry.path));
    setSelectedPaths((current) => reconcileFileSelection(current, availablePaths));
    setSelectionAnchorPath((current) => current && availablePaths.has(current) ? current : null);
  }, [entries]);

  useEffect(() => {
    if (activePanel !== "files" || selectedPaths.size === 0) return;
    const clearSelectionOnEscape = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== "Escape"
        || event.defaultPrevented
        || document.querySelector('[role="dialog"], [role="menu"]')
      ) {
        return;
      }
      event.preventDefault();
      clearBatchSelection();
    };
    document.addEventListener("keydown", clearSelectionOnEscape);
    return () => document.removeEventListener("keydown", clearSelectionOnEscape);
  }, [activePanel, selectedPaths.size]);

  useEffect(() => {
    if (selectedFilePath && !fileListingLoading && !entries.some((entry) => entry.path === selectedFilePath)) {
      onClosePreview();
    }
  }, [entries, fileListingLoading, onClosePreview, selectedFilePath]);

  useEffect(() => {
    if (!rowActionMenu) return;
    const frame = window.requestAnimationFrame(() => {
      rowActionMenuRef.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]')?.focus();
    });
    const closeOnPointerDown = (event: globalThis.PointerEvent) => {
      if (!rowActionMenuRef.current?.contains(event.target as Node)) closeRowActionMenu(false);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRowActionMenu(true);
      }
    };
    const closeOnViewportChange = () => closeRowActionMenu(false);
    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("scroll", closeOnViewportChange, true);
    window.addEventListener("resize", closeOnViewportChange);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("scroll", closeOnViewportChange, true);
      window.removeEventListener("resize", closeOnViewportChange);
    };
  }, [rowActionMenu]);

  function clearBatchSelection() {
    setSelectedPaths(new Set());
    setSelectionAnchorPath(null);
  }

  function closeRowActionMenu(restoreFocus: boolean) {
    setRowActionMenu(null);
    if (restoreFocus && rowActionTriggerRef.current?.isConnected) {
      window.requestAnimationFrame(() => rowActionTriggerRef.current?.focus());
    }
  }

  function openRowActionMenu(event: MouseEvent<HTMLButtonElement>, entry: FileEntry) {
    event.stopPropagation();
    const bounds = event.currentTarget.getBoundingClientRect();
    const menuHeight = 224;
    const top = window.innerHeight - bounds.bottom >= menuHeight
      ? bounds.bottom + 5
      : Math.max(8, bounds.top - menuHeight - 5);
    rowActionTriggerRef.current = event.currentTarget;
    setRowActionMenu({ entry, top, right: Math.max(8, window.innerWidth - bounds.right) });
  }

  function openEntryFromRow(entry: FileEntry) {
    if (fileListingLoading || operationSubmitting || !entry.isSafe) {
      return;
    }
    if (entry.kind === "directory") fileListRef.current?.focus({ preventScroll: true });
    clearBatchSelection();
    onOpenEntry(entry);
  }

  function updateBatchSelection(entry: FileEntry, mode: "toggle" | "range") {
    if (!desktopMultiSelect || operationSubmitting || !entry.isSafe) return;
    setSelectedPaths((current) => updateFileSelection(current, selectablePaths, entry.path, selectionAnchorPath, mode));
    if (mode === "toggle" || !selectionAnchorPath || !selectablePaths.includes(selectionAnchorPath)) {
      setSelectionAnchorPath(entry.path);
    }
  }

  function handleRowClick(event: MouseEvent<HTMLDivElement>, entry: FileEntry) {
    if (compactLayout && mobileSelecting) { updateBatchSelection(entry, "toggle"); return; }
    if (desktopMultiSelect && (event.metaKey || event.ctrlKey)) {
      updateBatchSelection(entry, "toggle");
      return;
    }
    if (desktopMultiSelect && event.shiftKey) {
      updateBatchSelection(entry, "range");
      return;
    }
    event.currentTarget.focus({ preventScroll: true });
    openEntryFromRow(entry);
  }

  function handleRowPointerDown(event: ReactPointerEvent<HTMLDivElement>, entry: FileEntry) {
    if (!desktopMultiSelect || !entry.isSafe || !(event.metaKey || event.ctrlKey || event.shiftKey)) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLDivElement>, entry: FileEntry) {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key === " " && desktopMultiSelect && (event.metaKey || event.ctrlKey || event.shiftKey)) {
      event.preventDefault();
      updateBatchSelection(entry, event.shiftKey ? "range" : "toggle");
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    openEntryFromRow(entry);
  }

  return {
    compactLayout, selectedStoragePool, hasStoragePool, fileListRef, sortedEntries, fileSort, setFileSort,
    mobileSelecting, setMobileSelecting, selectedPaths, selectedEntries, clearBatchSelection, updateBatchSelection,
    handleRowClick, handleRowPointerDown, handleRowKeyDown, clearFileInteraction, transfers, actions,
    rowActionMenu, rowActionMenuRef, openRowActionMenu, closeRowActionMenu
  };
}
