/**
 * [INPUT]: 存储池列表、当前会话和工作区导航协作回调。
 * [OUTPUT]: 文件浏览、搜索、路径导航和请求竞态状态。
 * [POS]: 工作区文件浏览领域边界，负责读取与搜索，不包含文件变更权限编排。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  getFileMeta,
  getFiles,
  searchIndex,
  updateSessionPath,
  type FileEntry,
  type FileListing,
  type IndexSearchRequest,
  type IndexSearchResult,
  type Session,
  type StoragePool
} from "../api.js";
import type { AppStatus } from "../config/status.js";
import {
  defaultWorkspaceSearchOptions,
  hasWorkspaceSearchFilters,
  type WorkspaceSearchOptions
} from "../components/workspace/WorkspacePane.js";
import { loadFileListingForView } from "./session.js";
import { toErrorMessage } from "./format.js";
import { workspaceParentPath } from "./chat-paths.js";
import { isPathWithinStoragePool } from "./workspace-paths.js";

export interface WorkspaceFileBrowserState {
  selectedStoragePoolId: string;
  selectedStoragePool: StoragePool | undefined;
  currentPath: string;
  breadcrumbs: string[];
  fileListingLoading: boolean;
  entries: FileEntry[];
  gitStatus: FileListing["git"];
  selectedFilePath: string | null;
  searchQuery: string;
  searchOptions: WorkspaceSearchOptions;
  searchResults: IndexSearchResult[] | null;
  searchNextCursor: string | null;
  selectedStoragePoolIdRef: { current: string };
  currentPathRef: { current: string };
  activeSearchQueryRef: { current: string };
  setSearchQuery: (query: string) => void;
  setSearchOptions: (options: WorkspaceSearchOptions) => void;
  setSelectedFilePath: (path: string | null) => void;
  setEntries: (entries: FileEntry[] | ((current: FileEntry[]) => FileEntry[])) => void;
  selectStoragePool: (poolId: string) => void;
  refreshFiles: () => Promise<void>;
  refreshCurrentFileListing: (query?: string, visible?: boolean) => Promise<boolean>;
  submitSearch: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  applySearchFilters: (options?: WorkspaceSearchOptions) => void;
  loadMoreSearchResults: () => void;
  openDirectory: (pathname: string) => Promise<void>;
  openWorkspacePath: (pathname: string) => Promise<void>;
  openEntry: (entry: FileEntry) => void;
  openDownloadedDirectory: (storagePoolId: string, pathname: string) => void;
  goUp: () => void;
  goToBreadcrumb: (index: number) => void;
  goToStoragePool: () => void;
  beginFileListingRequest: (visible?: boolean) => number;
  finishFileListingRequest: (requestId: number) => boolean;
  isCurrentFileListingRequest: (requestId: number) => boolean;
  commitFileListing: (requestId: number, listing: FileListing) => boolean;
}

interface UseWorkspaceFileBrowserOptions {
  storagePoolOptions: StoragePool[];
  session: Session | null;
  selectedStoragePoolIdRef?: { current: string };
  onStatus: (status: AppStatus) => void;
  onError: (message: string | null) => void;
  onWarning: (message: string | null) => void;
  onSessionUpdate: (session: Session) => void;
  reloadSessions: () => Promise<boolean>;
  onClearEditor: () => void;
  onClearComposerPath: () => void;
  onMobileView: (view: "chat" | "workspace") => void;
  onFilesPanelActivate: () => void;
  onStoragePoolSelected: (pool: StoragePool) => void;
  pathOutsideStoragePoolMessage: string;
  storagePoolRequiredMessage: string;
}

export function useWorkspaceFileBrowser({
  storagePoolOptions,
  session,
  onStatus,
  onError,
  onWarning,
  onSessionUpdate,
  reloadSessions,
  onClearEditor,
  onClearComposerPath,
  onMobileView,
  onFilesPanelActivate,
  onStoragePoolSelected,
  pathOutsideStoragePoolMessage,
  storagePoolRequiredMessage,
  selectedStoragePoolIdRef: externalSelectedStoragePoolIdRef
}: UseWorkspaceFileBrowserOptions): WorkspaceFileBrowserState {
  const [selectedStoragePoolId, setSelectedStoragePoolId] = useState("");
  const [currentPath, setCurrentPath] = useState(".");
  const [fileListingLoading, setFileListingLoading] = useState(false);
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [gitStatus, setGitStatus] = useState<FileListing["git"]>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOptions, setSearchOptions] = useState<WorkspaceSearchOptions>(() => defaultWorkspaceSearchOptions());
  const [searchResults, setSearchResults] = useState<IndexSearchResult[] | null>(null);
  const [searchNextCursor, setSearchNextCursor] = useState<string | null>(null);
  const fileListingRequestId = useRef(0);
  const internalSelectedStoragePoolIdRef = useRef(selectedStoragePoolId);
  const selectedStoragePoolIdRef = externalSelectedStoragePoolIdRef ?? internalSelectedStoragePoolIdRef;
  const currentPathRef = useRef(currentPath);
  const activeSearchQueryRef = useRef("");
  const pendingDownloadedDirectoryRef = useRef<{ storagePoolId: string; path: string } | null>(null);
  const selectedStoragePool = useMemo(
    () => storagePoolOptions.find((pool) => pool.id === selectedStoragePoolId),
    [selectedStoragePoolId, storagePoolOptions]
  );
  const breadcrumbs = useMemo(
    () => (currentPath === "." ? [] : currentPath.split("/").filter(Boolean)),
    [currentPath]
  );

  const beginFileListingRequest = useCallback((visible = false) => {
    fileListingRequestId.current += 1;
    setFileListingLoading(visible);
    return fileListingRequestId.current;
  }, []);
  const isCurrentFileListingRequest = useCallback(
    (requestId: number) => fileListingRequestId.current === requestId,
    []
  );
  const finishFileListingRequest = useCallback((requestId: number) => {
    if (!isCurrentFileListingRequest(requestId)) return false;
    setFileListingLoading(false);
    return true;
  }, [isCurrentFileListingRequest]);
  const commitFileListing = useCallback((requestId: number, listing: FileListing) => {
    if (!isCurrentFileListingRequest(requestId)) return false;
    setEntries(listing.entries);
    setGitStatus(listing.git);
    setFileListingLoading(false);
    return true;
  }, [isCurrentFileListingRequest]);

  const clearSearch = useCallback(() => {
    setSearchQuery("");
    activeSearchQueryRef.current = "";
    setSearchResults(null);
    setSearchNextCursor(null);
  }, []);

  const executeAdvancedSearch = useCallback(async (
    options = searchOptions,
    cursor: string | null = null,
    append = false,
    visible = true
  ): Promise<boolean> => {
    const query = searchQuery.trim();
    const hasFilters = hasWorkspaceSearchFilters(options);
    if (!selectedStoragePoolId) return false;
    if (!query && !hasFilters) {
      activeSearchQueryRef.current = "";
      setSearchResults(null);
      setSearchNextCursor(null);
      await refreshCurrentFileListing();
      return true;
    }

    onStatus("searching");
    activeSearchQueryRef.current = query || "__filters__";
    const requestId = beginFileListingRequest(visible);
    try {
      const request: IndexSearchRequest = {
        storagePoolId: selectedStoragePoolId,
        path: currentPath,
        sort: options.sort,
        cursor,
        limit: 50,
        ...(query ? { query } : {}),
        ...(options.fileType ? { categories: [options.fileType] } : {}),
        ...(options.modifiedFrom ? { modifiedFrom: `${options.modifiedFrom}T00:00:00.000Z` } : {}),
        ...(options.modifiedTo ? { modifiedTo: `${options.modifiedTo}T23:59:59.999Z` } : {}),
        ...(options.sizeMin.trim() && Number.isFinite(Number(options.sizeMin)) && Number(options.sizeMin) >= 0 ? { sizeMin: Number(options.sizeMin) } : {}),
        ...(options.sizeMax.trim() && Number.isFinite(Number(options.sizeMax)) && Number(options.sizeMax) >= 0 ? { sizeMax: Number(options.sizeMax) } : {})
      };
      const page = await searchIndex(request);
      const combined = append ? [...(searchResults ?? []), ...page.files] : page.files;
      if (!commitFileListing(requestId, { entries: combined.map(indexSearchResultToFileEntry), git: null })) return false;
      setSearchResults(combined);
      setSearchNextCursor(page.nextCursor);
      setSelectedFilePath(null);
      onStatus("ready");
      return true;
    } catch (error: unknown) {
      if (!isCurrentFileListingRequest(requestId)) return false;
      finishFileListingRequest(requestId);
      onError(toErrorMessage(error));
      onStatus("error");
      return false;
    }
  }, [beginFileListingRequest, commitFileListing, currentPath, finishFileListingRequest, isCurrentFileListingRequest, onError, onStatus, searchOptions, searchQuery, searchResults, selectedStoragePoolId]);

  const refreshCurrentFileListing = useCallback(async (
    query = activeSearchQueryRef.current,
    visible = false
  ): Promise<boolean> => {
    if (!selectedStoragePoolId) return false;
    if (query) return executeAdvancedSearch(undefined, null, false, visible);
    const requestId = beginFileListingRequest(visible);
    try {
      const listing = await loadFileListingForView(selectedStoragePoolId, currentPath, query);
      return commitFileListing(requestId, listing);
    } catch (error) {
      finishFileListingRequest(requestId);
      throw error;
    }
  }, [beginFileListingRequest, commitFileListing, currentPath, executeAdvancedSearch, finishFileListingRequest, selectedStoragePoolId]);

  const refreshFiles = useCallback(async () => {
    if (!selectedStoragePoolId) return;
    const requestStoragePoolId = selectedStoragePoolId;
    onStatus(activeSearchQueryRef.current ? "searching" : "loading");
    try {
      const committed = await refreshCurrentFileListing(activeSearchQueryRef.current, true);
      if (committed && selectedStoragePoolIdRef.current === requestStoragePoolId) onStatus("ready");
    } catch (error: unknown) {
      if (selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      onError(toErrorMessage(error));
      onStatus("error");
    }
  }, [onError, onStatus, refreshCurrentFileListing, selectedStoragePoolId]);

  const openDirectory = useCallback(async (pathname: string) => {
    if (!selectedStoragePoolId || !selectedStoragePool) return;
    const requestStoragePoolId = selectedStoragePool.id;
    if (!isPathWithinStoragePool(pathname, selectedStoragePool.path)) {
      onError(pathOutsideStoragePoolMessage);
      return;
    }
    onStatus("loading");
    onError(null);
    clearSearch();
    setSelectedFilePath(null);
    const requestId = beginFileListingRequest(true);
    try {
      const listing = await getFiles(selectedStoragePool.id, pathname);
      if (!isCurrentFileListingRequest(requestId) || selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      commitFileListing(requestId, listing);
      setCurrentPath(pathname);
      currentPathRef.current = pathname;
      const updatedSession = session ? await updateSessionPath(session.id, `${requestStoragePoolId}/${pathname}`) : null;
      if (!isCurrentFileListingRequest(requestId) || selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      if (updatedSession) onSessionUpdate(updatedSession);
      if (!(await reloadSessions())) return;
      onStatus("ready");
    } catch (error: unknown) {
      if (!isCurrentFileListingRequest(requestId) || selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      finishFileListingRequest(requestId);
      onError(toErrorMessage(error));
      onStatus("error");
    }
  }, [beginFileListingRequest, clearSearch, commitFileListing, finishFileListingRequest, isCurrentFileListingRequest, onError, onSessionUpdate, onStatus, pathOutsideStoragePoolMessage, reloadSessions, selectedStoragePool, selectedStoragePoolId, session]);

  const selectStoragePool = useCallback((poolId: string) => {
    const pool = storagePoolOptions.find((item) => item.id === poolId);
    if (!pool) return;
    beginFileListingRequest(true);
    selectedStoragePoolIdRef.current = pool.id;
    currentPathRef.current = pool.path;
    activeSearchQueryRef.current = "";
    setSearchQuery("");
    setSearchResults(null);
    setSearchNextCursor(null);
    setSelectedFilePath(null);
    setEntries([]);
    setGitStatus(null);
    setSelectedStoragePoolId(pool.id);
    setCurrentPath(pool.path);
    onClearEditor();
    onClearComposerPath();
    onWarning(null);
    onStoragePoolSelected(pool);
  }, [beginFileListingRequest, onClearComposerPath, onClearEditor, onStoragePoolSelected, onWarning, storagePoolOptions]);

  const openEntry = useCallback((entry: FileEntry) => {
    if (!entry.isSafe) return;
    if (entry.kind === "directory") void openDirectory(entry.path);
    else if (entry.kind === "file") {
      setSelectedFilePath(entry.path);
      onMobileView("workspace");
    }
  }, [onMobileView, openDirectory]);

  const openWorkspacePath = useCallback(async (pathname: string) => {
    if (!selectedStoragePoolId || !selectedStoragePool) {
      onWarning(storagePoolRequiredMessage);
      return;
    }
    onMobileView("workspace");
    onFilesPanelActivate();
    onStatus("loading");
    onError(null);
    const requestId = beginFileListingRequest(true);
    const requestStoragePoolId = selectedStoragePool.id;
    const hadActiveSearch = Boolean(activeSearchQueryRef.current);
    try {
      const linkedMeta = await getFileMeta(selectedStoragePool.id, pathname);
      if (selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      if (linkedMeta.kind === "directory") {
        await openDirectory(linkedMeta.path);
        return;
      }
      clearSearch();
      const parentPath = workspaceParentPath(linkedMeta.path);
      if (currentPathRef.current !== parentPath || hadActiveSearch) {
        await openDirectory(parentPath);
        if (selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      }
      setSelectedFilePath(linkedMeta.path);
      finishFileListingRequest(requestId);
      onStatus("ready");
    } catch (error: unknown) {
      if (selectedStoragePoolIdRef.current !== requestStoragePoolId) return;
      finishFileListingRequest(requestId);
      onError(toErrorMessage(error));
      onStatus("error");
    }
  }, [beginFileListingRequest, clearSearch, finishFileListingRequest, onError, onFilesPanelActivate, onMobileView, onStatus, onWarning, openDirectory, selectedStoragePool, selectedStoragePoolId, storagePoolRequiredMessage]);

  const openDownloadedDirectory = useCallback((storagePoolId: string, pathname: string) => {
    onMobileView("workspace");
    onFilesPanelActivate();
    if (selectedStoragePoolIdRef.current !== storagePoolId) {
      pendingDownloadedDirectoryRef.current = { storagePoolId, path: pathname };
      selectStoragePool(storagePoolId);
      return;
    }
    void openDirectory(pathname);
  }, [onFilesPanelActivate, onMobileView, openDirectory, selectStoragePool]);

  const submitSearch = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await executeAdvancedSearch();
  }, [executeAdvancedSearch]);
  const applySearchFilters = useCallback((options?: WorkspaceSearchOptions) => {
    if (options) setSearchOptions(options);
    void executeAdvancedSearch(options ?? searchOptions);
  }, [executeAdvancedSearch, searchOptions]);
  const loadMoreSearchResults = useCallback(() => {
    if (searchNextCursor) void executeAdvancedSearch(searchOptions, searchNextCursor, true);
  }, [executeAdvancedSearch, searchNextCursor, searchOptions]);
  const goUp = useCallback(() => {
    if (!selectedStoragePool || currentPath === selectedStoragePool.path) return;
    void openDirectory(currentPath.split("/").slice(0, -1).join("/") || ".");
  }, [currentPath, openDirectory, selectedStoragePool]);
  const goToBreadcrumb = useCallback((index: number) => {
    if (!selectedStoragePool) return;
    const nextPath = index < 0 ? selectedStoragePool.path : breadcrumbs.slice(0, index + 1).join("/");
    void openDirectory(nextPath || selectedStoragePool.path);
  }, [breadcrumbs, openDirectory, selectedStoragePool]);
  const goToStoragePool = useCallback(() => {
    if (selectedStoragePool) void openDirectory(selectedStoragePool.path);
  }, [openDirectory, selectedStoragePool]);

  useEffect(() => {
    selectedStoragePoolIdRef.current = selectedStoragePoolId;
    currentPathRef.current = currentPath;
  }, [currentPath, selectedStoragePoolId]);
  useEffect(() => {
    if (!selectedStoragePool) return;
    let active = true;
    const requestId = beginFileListingRequest(true);
    onStatus("loading");
    onError(null);
    clearSearch();
    setSelectedFilePath(null);
    onClearEditor();
    getFiles(selectedStoragePool.id, selectedStoragePool.path).then((listing) => {
      if (!active || !isCurrentFileListingRequest(requestId)) return;
      setCurrentPath(selectedStoragePool.path);
      currentPathRef.current = selectedStoragePool.path;
      commitFileListing(requestId, listing);
      onStatus("ready");
    }).catch((error: unknown) => {
      if (!active || !isCurrentFileListingRequest(requestId)) return;
      finishFileListingRequest(requestId);
      onError(toErrorMessage(error));
      onStatus("error");
    });
    return () => { active = false; };
  }, [beginFileListingRequest, clearSearch, commitFileListing, finishFileListingRequest, isCurrentFileListingRequest, onClearEditor, onError, onStatus, selectedStoragePool]);
  useEffect(() => {
    const pending = pendingDownloadedDirectoryRef.current;
    if (!pending || pending.storagePoolId !== selectedStoragePoolId) return;
    pendingDownloadedDirectoryRef.current = null;
    void openDirectory(pending.path);
  }, [openDirectory, selectedStoragePoolId]);

  return {
    selectedStoragePoolId, selectedStoragePool, currentPath, breadcrumbs, fileListingLoading,
    entries, gitStatus, selectedFilePath, searchQuery, searchOptions, searchResults, searchNextCursor,
    selectedStoragePoolIdRef, currentPathRef, activeSearchQueryRef,
    setSearchQuery, setSearchOptions, setSelectedFilePath, setEntries,
    selectStoragePool, refreshFiles, refreshCurrentFileListing, submitSearch, applySearchFilters,
    loadMoreSearchResults, openDirectory, openWorkspacePath, openEntry, openDownloadedDirectory,
    goUp, goToBreadcrumb, goToStoragePool, beginFileListingRequest, finishFileListingRequest,
    isCurrentFileListingRequest, commitFileListing
  };
}

function indexSearchResultToFileEntry(result: IndexSearchResult): FileEntry {
  return {
    name: result.name,
    path: result.path,
    kind: "file",
    sizeBytes: result.sizeBytes,
    modifiedAt: new Date(result.mtimeMs).toISOString(),
    isSafe: true,
    ...(result.mimeType ? { mimeType: result.mimeType } : {})
  };
}
