/**
 * [INPUT]: 文件索引搜索请求的类型。
 * [OUTPUT]: 工作区搜索草稿、默认值和筛选状态判断。
 * [POS]: 文件浏览领域的纯搜索契约，不依赖 React 或界面组件。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { IndexSearchCategory, IndexSearchRequest } from "../api.js";

export interface WorkspaceSearchOptions {
  fileType: IndexSearchCategory | "";
  modifiedFrom: string;
  modifiedTo: string;
  sizeMin: string;
  sizeMax: string;
  sort: NonNullable<IndexSearchRequest["sort"]>;
}

export function defaultWorkspaceSearchOptions(): WorkspaceSearchOptions {
  return {
    fileType: "",
    modifiedFrom: "",
    modifiedTo: "",
    sizeMin: "",
    sizeMax: "",
    sort: { field: "relevance", direction: "desc" }
  };
}

export function hasWorkspaceSearchFilters(options: WorkspaceSearchOptions): boolean {
  return Boolean(options.fileType || options.modifiedFrom || options.modifiedTo || options.sizeMin || options.sizeMax)
    || options.sort.field !== "relevance"
    || options.sort.direction !== "desc";
}
