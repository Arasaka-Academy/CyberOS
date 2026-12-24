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
});
