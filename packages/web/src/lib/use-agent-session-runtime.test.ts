import { describe, expect, it } from "vitest";
import { composeAgentMessage, hasActiveAgentTurn } from "./agent-composer.js";
import { isAgentSession } from "./session.js";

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
});
