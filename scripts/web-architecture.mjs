import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import ts from "typescript";

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"];
const SOURCE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx)$/u;

/**
 * [INPUT]: CyberOS Web source tree.
 * [OUTPUT]: Feature, platform, data and configuration dependency violations.
 * [POS]: Architecture gate for the incremental frontend refactor.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

export async function findWebArchitectureViolations(sourceRoot = defaultSourceRoot()) {
  const files = await collectSourceFiles(sourceRoot);
  const violations = [];
  const metadata = new Map(files.map((file) => [file, classifyFile(sourceRoot, file)]));

  for (const file of files) {
    const owner = metadata.get(file);
    if (owner.kind === "other") continue;
    const source = await readFile(file, "utf8");
    for (const { fileName: specifier, pos } of ts.preProcessFile(source).importedFiles) {
      if (!specifier.startsWith(".")) continue;
      const target = await resolveSourceImport(file, specifier);
      if (!target) continue;
      const targetOwner = metadata.get(target) ?? classifyFile(sourceRoot, target);
      const line = source.slice(0, pos).split("\n").length;
      if (owner.kind === "feature" && targetOwner.kind === "feature" && owner.domain !== targetOwner.domain) {
        violations.push({
          file,
          line,
          rule: "feature-cross-domain",
          message: `feature '${owner.domain}' cannot import feature '${targetOwner.domain}' directly`
        });
      }
      if (owner.kind === "feature" && isAppEntry(target)) {
        violations.push({
          file,
          line,
          rule: "feature-app-entry",
          message: "features cannot import App.tsx directly"
        });
      }
      if (owner.kind === "model" && (isComponentPath(target) || isAppEntry(target))) {
        violations.push({
          file,
          line,
          rule: "model-ui-import",
          message: "data and configuration cannot import App.tsx or UI components"
        });
      }
      if (owner.kind === "platform" && (targetOwner.kind === "feature" || isComponentPath(target))) {
        violations.push({
          file,
          line,
          rule: "platform-ui-import",
          message: "platform modules cannot import feature or component implementation"
        });
      }
      if (owner.kind === "platform" && owner.domain === "api-client") {
        const entry = path.relative(sourceRoot, target);
        if (entry === "api.ts" || entry === "App.tsx") {
          violations.push({
            file,
            line,
            rule: "platform-api-entry",
            message: `API clients cannot import ${entry} directly`
          });
        }
      }
    }
  }
  return violations;
}

export async function assertWebArchitecture(sourceRoot = defaultSourceRoot()) {
  const violations = await findWebArchitectureViolations(sourceRoot);
  if (violations.length > 0) {
    const details = violations.map(({ file, line, rule, message }) => `${file}:${line} [${rule}] ${message}`).join("\n");
    throw new Error(`Web architecture boundary violations\n${details}`);
  }
}

async function collectSourceFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectSourceFiles(fullPath));
    else if (SOURCE_FILE_PATTERN.test(entry.name) && !entry.name.includes(".test.")) files.push(fullPath);
  }
  return files;
}

function classifyFile(sourceRoot, file) {
  const relative = path.relative(sourceRoot, file).split(path.sep);
  if (relative[0] === "features" && relative[1]) return { kind: "feature", domain: relative[1] };
  if (relative[0] === "platform") return { kind: "platform", domain: relative[1] ?? null };
  if (relative[0] === "lib" || relative[0] === "config") return { kind: "model", domain: null };
  return { kind: "other", domain: null };
}

function isAppEntry(file) {
  return path.basename(file).toLowerCase() === "app.tsx";
}

function isComponentPath(file) {
  return file.split(path.sep).includes("components");
}

async function resolveSourceImport(importer, specifier) {
  const base = path.resolve(path.dirname(importer), specifier);
  const candidates = [base, ...SOURCE_EXTENSIONS.map((extension) => `${base.replace(/\.js$/u, "")}${extension}`), ...SOURCE_EXTENSIONS.map((extension) => path.join(base, `index${extension}`))];
  for (const candidate of candidates) {
    try {
      const candidateStat = await stat(candidate);
      if (candidateStat.isFile()) return candidate;
    } catch {
      // An import may point to a generated or package-owned module. Those are outside this gate.
    }
  }
  return null;
}

function defaultSourceRoot() {
  return fileURLToPath(new globalThis.URL("../packages/web/src/", import.meta.url));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await assertWebArchitecture(process.argv[2] ? path.resolve(process.argv[2]) : defaultSourceRoot());
}
