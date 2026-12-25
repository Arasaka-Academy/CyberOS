import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { findWebArchitectureViolations } from "./web-architecture.mjs";

const fixtures = [];

afterEach(async () => {
  await Promise.all(fixtures.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

async function fixture(files) {
  const root = await mkdtemp(path.join(os.tmpdir(), "cyberos-web-architecture-"));
  fixtures.push(root);
  for (const [relative, content] of Object.entries(files)) {
    const file = path.join(root, relative);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  return root;
}

describe("web architecture boundaries", () => {
  it("passes an empty staged layout and unrelated existing modules", async () => {
    const root = await fixture({
      "App.tsx": "export function App() { return null; }\n",
      "components/common/Button.tsx": "export function Button() { return null; }\n"
    });
    await expect(findWebArchitectureViolations(root)).resolves.toEqual([]);
  });

  it("rejects direct imports between feature domains", async () => {
    const root = await fixture({
      "features/chat/view.tsx": 'import { files } from "../files/model.js";\nexport { files };\n',
      "features/files/model.ts": "export const files = [];\n"
    });
    const violations = await findWebArchitectureViolations(root);
    expect(violations).toEqual([expect.objectContaining({ rule: "feature-cross-domain", message: expect.stringContaining("chat") })]);
  });

  it("rejects platform imports of feature and component implementations", async () => {
    const root = await fixture({
      "platform/events/client.ts": 'import { Chat } from "../../components/chat/ChatPane.js";\nimport { Files } from "../../features/files/FilesPanel.js";\nexport { Chat, Files };\n',
      "components/chat/ChatPane.tsx": "export const Chat = null;\n",
      "features/files/FilesPanel.tsx": "export const Files = null;\n"
    });
    const violations = await findWebArchitectureViolations(root);
    expect(violations).toHaveLength(2);
    expect(violations.map((item) => item.rule)).toEqual(["platform-ui-import", "platform-ui-import"]);
  });

  it("rejects feature imports of the app entry", async () => {
    const root = await fixture({
      "features/chat/view.tsx": 'import { App } from "../../App.js";\nexport { App };\n',
      "App.tsx": "export const App = null;\n"
    });
    await expect(findWebArchitectureViolations(root)).resolves.toEqual([
      expect.objectContaining({ rule: "feature-app-entry" })
    ]);
  });

  it("keeps domain data and configuration independent of the UI", async () => {
    const root = await fixture({
      "App.tsx": "export const App = null;",
      "components/workspace/WorkspacePane.tsx": 'export * from "../../lib/workspace-search.js";',
      "lib/workspace-search.ts": "export type WorkspaceSearchOptions = string;",
      "lib/use-workspace-file-browser.ts": [
        'import type { WorkspaceSearchOptions } from "./workspace-search.js";',
        'import type { WorkspaceSearchOptions } from "../components/workspace/WorkspacePane.js";'
      ].join("\n"),
      "lib/use-agent-turn.ts": 'export * from "../components/workspace/WorkspacePane.js";',
      "config/workspace-panels.ts": 'export const load = () => import("../App.js");'
    });
    const violations = await findWebArchitectureViolations(root);
    expect(violations).toHaveLength(3);
    expect(violations).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: "model-ui-import", line: 1, file: expect.stringContaining("use-agent-turn.ts") }),
      expect.objectContaining({ rule: "model-ui-import", line: 2, file: expect.stringContaining("use-workspace-file-browser.ts") }),
      expect.objectContaining({ rule: "model-ui-import", line: 1, file: expect.stringContaining("workspace-panels.ts") })
    ]));
  });

  it("rejects API clients referencing the compatibility entry or application shell", async () => {
    const root = await fixture({
      "api.ts": "export type FileEntry = string;\n",
      "App.tsx": "export function App() { return null; }\n",
      "platform/api-client/files-api.ts": [
        'import type { FileEntry } from "../../api.js";',
        'export * from "../../api.js";',
        'export const load = () => import(/* lazy */ "../../App.js");'
      ].join("\n")
    });
    await expect(findWebArchitectureViolations(root)).resolves.toMatchObject([
      { rule: "platform-api-entry", line: 1, message: expect.stringContaining("api.ts") },
      { rule: "platform-api-entry", line: 2, message: expect.stringContaining("api.ts") },
      { rule: "platform-api-entry", line: 3, message: expect.stringContaining("App.tsx") }
    ]);
  });

  it("allows the public entry to re-export clients and clients to import local modules", async () => {
    const root = await fixture({
      "api.ts": 'export * from "./platform/api-client/files-api.js";\n',
      "platform/api-client/files-api.ts": [
        'import { request } from "./api.js";',
        '// import { old } from "../../api.js";',
        'export const files = () => request("/api/files");'
      ].join("\n"),
      "platform/api-client/api.ts": "export const request = fetch;\n"
    });
    await expect(findWebArchitectureViolations(root)).resolves.toEqual([]);
  });
});
