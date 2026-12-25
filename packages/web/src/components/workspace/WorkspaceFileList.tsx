/**
 * [INPUT]: 当前目录、搜索结果、Git 状态和文件选择交互。
 * [OUTPUT]: 文件表格、面包屑、排序和空状态。
 * [POS]: 只在文件面板可见时渲染，不持有跨面板的选择与排序状态。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, Checkbox, EmptyState, StatusBadge } from "@cyberos/ui";
import { ArrowDown, ArrowUp, GitBranch, HardDrive, LoaderCircle } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { FileEntry, IndexSearchResult } from "../../api.js";
import { describeFileVisual, isHiddenName } from "../../file-type-utils.js";
import { formatBytes } from "../../i18n/format.js";
import type { FileSortDirection, FileSortKey, FileSortState } from "../../lib/file-listing-sort.js";
import { formatFileModifiedAt } from "../../lib/format.js";
import { FileTypeIcon } from "../file/FileTypeIcon.js";
import { FileRowActions } from "./WorkspaceFileActions.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";
import type { WorkspaceFiles } from "./useWorkspaceFiles.js";

const EPOCH_DATE = new Date(0).toISOString();

export function storagePoolRootDepth(poolPath: string): number {
  const segments = poolPath.replaceAll("\\", "/").split("/").filter((segment) => segment && segment !== ".");
  return segments.length;
}

type ListingProps = Pick<WorkspacePaneProps,
  "selectedStoragePoolId" | "currentPath" | "breadcrumbs" | "selectedFilePath" | "fileListingLoading" |
  "searchResults" | "searchNextCursor" | "gitStatus" | "locale" | "onLoadMoreSearchResults" |
  "onGoToStoragePool" | "onGoToBreadcrumb" | "onInsertWorkspacePath"
>;

export function WorkspaceFileList({ listing, files, onOpenStorage }: {
  listing: ListingProps;
  files: WorkspaceFiles;
  onOpenStorage: () => void;
}) {
  const { t } = useTranslation();
  const {
    selectedStoragePoolId, currentPath, breadcrumbs, selectedFilePath, fileListingLoading, searchResults, searchNextCursor,
    gitStatus, locale, onLoadMoreSearchResults, onGoToStoragePool, onGoToBreadcrumb, onInsertWorkspacePath
  } = listing;
  const {
    compactLayout, selectedStoragePool, hasStoragePool, fileListRef, sortedEntries, fileSort, setFileSort,
    mobileSelecting, setMobileSelecting, selectedPaths, clearBatchSelection, updateBatchSelection,
    handleRowClick, handleRowPointerDown, handleRowKeyDown
  } = files;
  const storagePoolPathDepth = selectedStoragePool ? storagePoolRootDepth(selectedStoragePool.path) : 0;
  const visibleBreadcrumbs = selectedStoragePool ? breadcrumbs.slice(storagePoolPathDepth) : breadcrumbs;
  const searchResultByPath = useMemo(
    () => new Map((searchResults ?? []).map((result) => [result.path, result])),
    [searchResults]
  );
  const gitChangeCount = gitStatus
    ? gitStatus.summary.staged + gitStatus.summary.modified + gitStatus.summary.untracked + gitStatus.summary.conflicted
    : 0;
  const gitBranchLabel = gitStatus?.branch ?? gitStatus?.headSha ?? t("workspace.git.detached");
  const gitSummaryText = gitStatus
    ? [
        gitStatus.repositoryName,
        gitBranchLabel,
        gitStatus.dirty ? t("workspace.git.dirtyShort", { count: gitChangeCount }) : t("workspace.git.clean"),
        gitStatus.ahead > 0 ? t("workspace.git.aheadShort", { count: gitStatus.ahead }) : null,
        gitStatus.behind > 0 ? t("workspace.git.behindShort", { count: gitStatus.behind }) : null
      ]
        .filter((item): item is string => Boolean(item))
        .join(" · ")
    : "";
  const gitTooltip = gitStatus
    ? [
        `${t("workspace.git.repository")}: ${gitStatus.repositoryName}`,
        `${t("workspace.git.branch")}: ${gitBranchLabel}`,
        gitStatus.upstream ? `${t("workspace.git.upstream")}: ${gitStatus.upstream}` : null,
        gitStatus.ahead > 0 ? t("workspace.git.ahead", { count: gitStatus.ahead }) : null,
        gitStatus.behind > 0 ? t("workspace.git.behind", { count: gitStatus.behind }) : null,
        gitStatus.dirty ? t("workspace.git.dirty", { count: gitChangeCount }) : t("workspace.git.clean")
      ]
        .filter((item): item is string => Boolean(item))
        .join("\n")
    : "";
  const gitStatusState = gitStatus && (gitStatus.dirty || gitStatus.ahead > 0 || gitStatus.behind > 0) ? "warning" : "ready";

  return (
    <section className="file-browser" aria-label={t("workspace.fileBrowser")}>
      <header className="management-section-header files-list-header">
        {compactLayout ? (
          <UiButton variant="secondary" className="mobile-file-select secondary-button" type="button"
            aria-pressed={mobileSelecting}
            onClick={() => {
              setMobileSelecting((value) => !value);
              clearBatchSelection();
            }}
          >
            {t(mobileSelecting ? "mobile.done" : "mobile.select")}
          </UiButton>
        ) : null}
        <div className="files-list-title-block">
          <nav className="breadcrumbs files-content-breadcrumbs" aria-label={t("workspace.breadcrumbs")}>
            <UiButton variant="ghost"
              type="button"
              onClick={onGoToStoragePool}
              disabled={!selectedStoragePool || visibleBreadcrumbs.length === 0}
              aria-current={visibleBreadcrumbs.length === 0 ? "page" : undefined}
            >
              <HardDrive aria-hidden="true" size={14} />
              <span>{selectedStoragePool?.name ?? t("workspace.storagePoolPlaceholder")}</span>
            </UiButton>
            {visibleBreadcrumbs.map((crumb, index) => (
              <UiButton variant="ghost"
                key={`${crumb}-${index}`}
                type="button"
                onClick={() => onGoToBreadcrumb(selectedStoragePool ? storagePoolPathDepth + index : index)}
                disabled={index === visibleBreadcrumbs.length - 1}
                aria-current={index === visibleBreadcrumbs.length - 1 ? "page" : undefined}
              >
                <span>{crumb}</span>
              </UiButton>
            ))}
          </nav>
        </div>
        {gitStatus ? (
          <StatusBadge className="management-status-pill files-git-status" data-state={gitStatusState} data-tooltip={gitTooltip} aria-label={gitTooltip}>
            <GitBranch aria-hidden="true" size={13} />
            <span>{gitSummaryText}</span>
          </StatusBadge>
        ) : null}
      </header>

      {hasStoragePool || fileListingLoading ? (
        <div className="file-list-container" data-loading={fileListingLoading || undefined}>
          <div
            ref={fileListRef}
            className="file-list"
            role="table"
            tabIndex={-1}
            aria-busy={fileListingLoading || undefined}
            aria-label={t("workspace.table.files")}
            onClick={(event) => {
              if (event.target === event.currentTarget) clearBatchSelection();
            }}
          >
            <div className="file-row file-row-head" role="row">
              <span role="columnheader" aria-sort={fileSortAria(fileSort, "name")}>
                {t("workspace.table.name")}
              </span>
              <span className="file-actions-column" role="columnheader" aria-label={t("workspace.table.actions")} />
              {(["sizeBytes", "modifiedAt"] as const).map(key => {
                const label = t(key === "sizeBytes" ? "workspace.table.size" : "workspace.table.modified");
                return (
                  <span key={key} className="file-column-sort" role="columnheader" aria-sort={fileSortAria(fileSort, key)}>
                    <UiButton variant="ghost"
                      type="button"
                      className="file-sort-button"
                      onClick={() => setFileSort((current) => nextFileSort(current, key))}
                      aria-label={label}
                      data-tooltip={label}
                    >
                      <span>{label}</span>
                      {fileSort.key === key ? <SortDirectionIcon direction={fileSort.direction} /> : null}
                    </UiButton>
                  </span>
                );
              })}
            </div>
            <div
              key={`${selectedStoragePoolId}:${currentPath}`}
              className="file-list-entries"
              role="rowgroup"
              inert={fileListingLoading || undefined}
            >
              {sortedEntries.map((entry) => {
                const fileVisual = describeFileVisual(entry);
                const searchResult = searchResultByPath.get(entry.path);
                const isHidden = isHiddenName(entry.name);
                const modifiedAt = entry.modifiedAt === EPOCH_DATE ? t("common.dash") : formatFileModifiedAt(entry.modifiedAt);
                const displaySize =
                  entry.kind === "directory"
                    ? t("common.dash")
                    : entry.sizeBytes
                      ? formatBytes(entry.sizeBytes, locale)
                      : t("common.dash");
                return (
                  <div
                    key={entry.path}
                    className={[
                      "file-row",
                      entry.path === selectedFilePath ? "is-previewed" : "",
                      selectedPaths.has(entry.path) ? "is-batch-selected" : "",
                      isHidden ? "is-hidden" : ""
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onPointerDown={(event) => handleRowPointerDown(event, entry)}
                    onClick={(event) => handleRowClick(event, entry)}
                    onKeyDown={(event) => handleRowKeyDown(event, entry)}
                    tabIndex={entry.isSafe ? 0 : -1}
                    aria-disabled={!entry.isSafe}
                    aria-selected={selectedPaths.has(entry.path)}
                    aria-current={entry.path === selectedFilePath ? "true" : undefined}
                    data-previewed={entry.path === selectedFilePath || undefined}
                    role="row"
                  >
                    <span className={`file-name${searchResult ? " is-search-result" : ""}`} role="cell">
                      {compactLayout && mobileSelecting ? (
                        <Checkbox
                          className="mobile-file-checkbox"
                          checked={selectedPaths.has(entry.path)}
                          disabled={!entry.isSafe}
                          aria-label={entry.name}
                          onClick={(event) => event.stopPropagation()}
                          onChange={() => updateBatchSelection(entry, "toggle")}
                        />
                      ) : null}
                      <FileTypeIcon kind={fileVisual.kind} />
                      <span className="file-search-copy">
                        <span className="file-name-text">{entry.name}</span>
                        {compactLayout ? <small className="mobile-file-meta">{displaySize} · {modifiedAt}</small> : null}
                        {searchResult ? (
                          <span className="file-search-snippet">
                            <HighlightedSnippet result={searchResult} />
                            <small data-state={searchResult.extractionStatus}>{t("workspace.search.resultStatus", { status: t(`workspace.search.statuses.${searchResult.extractionStatus}`) })}</small>
                          </span>
                        ) : null}
                      </span>
                      {entry.gitStatus ? (
                        <span
                          className={`git-file-status git-file-status-${entry.gitStatus}`}
                          data-tooltip={t(`workspace.git.statuses.${entry.gitStatus}`)}
                          aria-label={t(`workspace.git.statuses.${entry.gitStatus}`)}
                        >
                          {gitFileStatusCode(entry.gitStatus)}
                        </span>
                      ) : null}
                    </span>
                    <FileRowActions t={t} files={files} entry={entry} onInsertWorkspacePath={onInsertWorkspacePath} />
                    <span role="cell">{displaySize}</span>
                    <span role="cell">
                      {modifiedAt}
                    </span>
                  </div>
                );
              })}
              {searchResults && searchNextCursor ? (
                <div className="workspace-search-more">
                  <UiButton variant="secondary" type="button" className="secondary-button" disabled={fileListingLoading} onClick={onLoadMoreSearchResults}>
                    {t("workspace.search.loadMore")}
                  </UiButton>
                </div>
              ) : null}
            </div>
          </div>
          {fileListingLoading ? (
            <div className="file-list-loading" role="status">
              <LoaderCircle className="spin" aria-hidden="true" size={14} />
              <span>{t("status.loading")}</span>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          className="workspace-empty-state"
          role="status"
          icon={<HardDrive aria-hidden="true" size={28} />}
          title={t("workspace.selectStoragePoolTitle")}
          description={t("workspace.selectStoragePoolBody")}
          actions={
            <UiButton variant="secondary" type="button" className="secondary-button" onClick={onOpenStorage}>
              {t("workspace.openStorageManagement")}
            </UiButton>
          }
        />
      )}
    </section>
  );
}

function nextFileSort(current: FileSortState, key: FileSortKey): FileSortState {
  if (current.key !== key) {
    return { key, direction: "desc" };
  }

  return { key, direction: current.direction === "desc" ? "asc" : "desc" };
}

function fileSortAria(sort: FileSortState, key: FileSortKey): "ascending" | "descending" | "none" {
  if (sort.key !== key) {
    return "none";
  }

  return sort.direction === "desc" ? "descending" : "ascending";
}

function SortDirectionIcon({ direction }: { direction: FileSortDirection }) {
  const Icon = direction === "desc" ? ArrowDown : ArrowUp;

  return <Icon aria-hidden="true" size={12} />;
}

function HighlightedSnippet({ result }: { result: IndexSearchResult }) {
  const { t } = useTranslation();
  if (!result.snippet) {
    return <span>{t("workspace.search.noSnippet")}</span>;
  }
  const ranges = result.highlightRanges
    .map((range) => ({
      start: Math.max(0, Math.min(result.snippet.length, range.start)),
      end: Math.max(0, Math.min(result.snippet.length, range.end))
    }))
    .filter((range) => range.end > range.start)
    .sort((left, right) => left.start - right.start);
  const content = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) continue;
    if (range.start > cursor) content.push(result.snippet.slice(cursor, range.start));
    content.push(<mark key={`${range.start}-${range.end}`}>{result.snippet.slice(range.start, range.end)}</mark>);
    cursor = range.end;
  }
  if (cursor < result.snippet.length) content.push(result.snippet.slice(cursor));
  return <span>{content}</span>;
}

function gitFileStatusCode(status: NonNullable<FileEntry["gitStatus"]>): string {
  switch (status) {
    case "tracked":
      return "T";
    case "staged":
      return "S";
    case "modified":
      return "M";
    case "untracked":
      return "U";
    case "conflicted":
      return "C";
  }
}
