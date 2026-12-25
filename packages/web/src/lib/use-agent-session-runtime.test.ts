import { describe, expect, it } from "vitest";
import { composeAgentMessage, hasActiveAgentTurn } from "./agent-composer.js";
import { isAgentSession } from "./session.js";
import { includeLinkedSession, sessionWorkspacePath } from "./use-agent-session-runtime.js";

describe("agent session runtime boundaries", () => {
  it("keeps voice sessions out of the agent session list", () => {
    const base = { id: "session-1", currentPath: "." };
    expect(isAgentSession({ ...base, kind: "voice" })).toBe(false);
    expect(isAgentSession({ ...base, kind: "chat" })).toBe(true);
  });

  it("composes an attached workspace path before submitting a message", () => {
    expect(composeAgentMessage("  inspect this  ", "docs/readme.md")).toBe("docs/readme.md\ninspect this");
    expect(composeAgentMessage("  inspect this  ", null)).toBe("inspect this");
  });

  it("only treats running jobs as active turns", () => {
    expect(hasActiveAgentTurn("job-1", "running")).toBe(true);
    expect(hasActiveAgentTurn("job-1", "queued")).toBe(false);
    expect(hasActiveAgentTurn(null, "running")).toBe(false);
  });

  it("includes an old linked session once without replacing its existing summary", () => {
    const linked = { id: "old", currentPath: ".", updatedAt: "2026-12-01" };
    const added = includeLinkedSession([], linked);
    expect(added).toEqual([{
      ...linked, createdAt: "", firstMessage: null, lastMessage: null, pendingApprovalCount: 0
    }]);
    const current = added.map((item) => ({ ...item, firstMessage: "Saved", pendingApprovalCount: 3 }));
    expect(includeLinkedSession(current, linked)).toBe(current);
  });

  it("keeps an empty storage pool on the default workspace path", () => {
    expect(sessionWorkspacePath("", "documents")).toBe(".");
    expect(sessionWorkspacePath("pool-1", "documents")).toBe("pool-1/documents");
  });
});
