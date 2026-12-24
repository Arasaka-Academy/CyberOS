/**
 * [INPUT]: 工作区相对路径和存储池根路径。
 * [OUTPUT]: 路径是否仍位于存储池边界内。
 * [POS]: 工作区路径安全边界，供文件浏览和操作复用。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
export function isPathWithinStoragePool(pathname: string, poolPath: string): boolean {
  const normalizedPath = pathname.replaceAll("\\", "/").replace(/^\.\/+/, "");
  if (normalizedPath.split("/").some((segment) => segment === ".." || segment.length === 0)) return false;
  if (!normalizedPath || normalizedPath === ".") return poolPath === ".";
  if (normalizedPath.startsWith("/")) return false;
  const normalizedPoolPath = poolPath.replaceAll("\\", "/").replace(/^\.\/+/, "").replace(/\/+$/u, "");
  if (!normalizedPoolPath || normalizedPoolPath === ".") return true;
  return normalizedPath === normalizedPoolPath || normalizedPath.startsWith(`${normalizedPoolPath}/`);
}
