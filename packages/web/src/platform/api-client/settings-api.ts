/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 模型、Agent 策略、MCP 和技能设置。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchEmpty, fetchField, jsonRequest } from "./http.js";

export type ModelProviderName = Shared.ModelProviderName;
export type ModelProviderKind = ModelProviderName;
export type AgentCapabilityId = Shared.AgentCapabilityId;
export type AgentCapabilityPolicyMode = Shared.AgentCapabilityPolicyMode;
export type ModelProviderSettings = Shared.PublicModelProviderSettings;

export interface ModelProviderSettingsInput {
  providerName?: ModelProviderName;
  baseUrl?: string | null;
  model?: string;
  apiKey?: string;
  clearApiKey?: boolean;
}

export type AgentCapabilityPolicySettings = Shared.PublicAgentCapabilityPolicySettings;
export type AgentMcpSettings = Shared.PublicAgentMcpConfiguration;
export type AgentMcpServer = Shared.PublicAgentMcpServer;
export type AgentSkillsSettings = Shared.PublicAgentSkillsConfiguration;
export type AgentSkill = Shared.AgentSkillRecord;
export type McpExposure = Shared.AgentMcpExposure;
export type McpAuthMode = Shared.AgentMcpAuthMode;

export interface AgentMcpServerInput {
  name: string;
  description: string;
  url: string;
  timeoutSeconds: number;
  exposure: McpExposure;
  authMode: McpAuthMode;
  allowInsecureHttp: boolean;
}

export async function getModelProviderSettings(): Promise<ModelProviderSettings> {
  return fetchField("/api/settings/model-provider", "settings");
}

export async function saveModelProviderSettings(
  input: ModelProviderSettingsInput
): Promise<ModelProviderSettings> {
  return fetchField("/api/settings/model-provider", "settings", jsonRequest("PATCH", input));
}

export async function getAgentCapabilityPolicySettings(): Promise<AgentCapabilityPolicySettings> {
  return fetchField("/api/settings/agent-capability-policy", "settings");
}

export async function saveAgentCapabilityPolicySettings(
  input: Pick<AgentCapabilityPolicySettings, "policies" | "fullAccess">
): Promise<AgentCapabilityPolicySettings> {
  return fetchField("/api/settings/agent-capability-policy", "settings", jsonRequest("PATCH", input));
}

export async function getAgentMcpSettings(): Promise<AgentMcpSettings> {
  return fetchField("/api/settings/mcp", "settings");
}

export async function saveBuiltInAgentMcpSettings(enabled: boolean): Promise<AgentMcpSettings["builtIn"]> {
  return fetchField("/api/settings/mcp/servers/builtin", "server", jsonRequest("PATCH", { enabled, confirmed: true }));
}

export async function createAgentMcpServer(input: AgentMcpServerInput): Promise<AgentMcpServer> {
  return await agentMcpServerRequest("/api/settings/mcp/servers", "POST", { ...input, confirmed: true });
}

export async function updateAgentMcpServer(
  id: string,
  input: Partial<AgentMcpServerInput> & { enabled?: boolean }
): Promise<AgentMcpServer> {
  return await agentMcpServerRequest(`/api/settings/mcp/servers/${encodeURIComponent(id)}`, "PATCH", {
    ...input,
    confirmed: true
  });
}

export async function deleteAgentMcpServer(id: string): Promise<void> {
  await fetchEmpty(`/api/settings/mcp/servers/${encodeURIComponent(id)}`, jsonRequest("DELETE", { confirmed: true }));
}

export async function saveAgentMcpCredentials(
  id: string,
  credentials: { bearerToken?: string; headers?: Record<string, string> }
): Promise<AgentMcpServer> {
  return await agentMcpServerRequest(
    `/api/settings/mcp/servers/${encodeURIComponent(id)}/credentials`,
    "PUT",
    { ...credentials, confirmed: true }
  );
}

export async function deleteAgentMcpCredentials(id: string): Promise<AgentMcpServer> {
  return await agentMcpServerRequest(
    `/api/settings/mcp/servers/${encodeURIComponent(id)}/credentials`,
    "DELETE",
    { confirmed: true }
  );
}

export async function testAgentMcpServer(id: string): Promise<AgentMcpServer> {
  return await agentMcpServerRequest(`/api/settings/mcp/servers/${encodeURIComponent(id)}/test`, "POST", {});
}

async function agentMcpServerRequest(url: string, method: string, body: object): Promise<AgentMcpServer> {
  return fetchField(url, "server", jsonRequest(method, body));
}

export async function getAgentSkills(sessionId?: string): Promise<AgentSkillsSettings> {
  const query = sessionId ? `?${new URLSearchParams({ sessionId }).toString()}` : "";
  return fetchField(`/api/settings/skills${query}`, "settings");
}

export async function importAgentSkill(input: {
  storagePoolId: string;
  path: string;
  replaceId?: string;
}): Promise<AgentSkill> {
  return await agentSkillRequest("/api/settings/skills/import", "POST", { ...input, confirmed: true });
}

export async function installGitAgentSkill(input: {
  url: string;
  ref?: string;
  subdirectory?: string;
  replaceId?: string;
}): Promise<AgentSkill> {
  return await agentSkillRequest("/api/settings/skills/install-git", "POST", { ...input, confirmed: true });
}

export async function setAgentSkillEnabled(id: string, enabled: boolean): Promise<AgentSkill> {
  return await agentSkillRequest(`/api/settings/skills/${encodeURIComponent(id)}`, "PATCH", {
    enabled,
    confirmed: true
  });
}

export async function updateAgentSkill(id: string): Promise<AgentSkill> {
  return await agentSkillRequest(`/api/settings/skills/${encodeURIComponent(id)}/update`, "POST", {
    confirmed: true
  });
}

export async function deleteAgentSkill(id: string): Promise<void> {
  await fetchEmpty(`/api/settings/skills/${encodeURIComponent(id)}`, jsonRequest("DELETE", { confirmed: true }));
}

async function agentSkillRequest(url: string, method: string, body: object): Promise<AgentSkill> {
  return fetchField(url, "skill", jsonRequest(method, body));
}
