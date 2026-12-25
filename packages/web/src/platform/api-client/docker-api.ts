/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: Docker 设置、镜像、容器与 Compose 操作，保留守护进程回滚结果。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchEmpty, fetchField, fetchJson, jsonRequest } from "./http.js";

export type DockerSummary = Shared.DockerSummary;
export type DockerImageSummary = Shared.DockerImageSummary;
export type DockerRegistryCredential = Shared.DockerRegistryCredentialSummary;
export type {
  DockerDaemonConfigSnapshot,
  DockerDaemonConfigUpdateInput,
  DockerDaemonConfigUpdateResult,
  DockerDaemonStatus,
  DockerImagePullInput,
  DockerImagePullResult,
  DockerImageRemoveInput,
  DockerImageRemoveResult,
  DockerRegistryCredentialCreateInput,
  DockerRegistryCredentialUpdateInput
} from "@cyberos/shared";
export type DockerContainer = DockerSummary["containers"][number];
export type DockerContainerDetails = Shared.DockerContainerDetails;
export type DockerNetworkDetails = Shared.DockerNetworkDetails;
export type DockerVolumeDetails = Shared.DockerVolumeDetails;
export type DockerComposeProject = DockerSummary["composeProjects"][number];
export type DockerComposeApp = Shared.DockerComposeAppSummary;
export type DockerComposeAppDetail = Shared.DockerComposeAppDetail;
export type DockerHostAccessCatalog = Shared.DockerHostAccessCatalog;
export type DockerOperation = Shared.DockerOperationRecord;

export interface DockerProposalResult {
  operation: DockerOperation;
  result?: Shared.DockerCreateResult;
}

export type DockerCreateProposalInput = ({ action: "create" } & Shared.DockerCreateInput);
export type DockerLifecycleProposalInput = {
  action: Exclude<Shared.DockerOperationAction, "create">;
  targetType?: Shared.DockerOperationTargetType;
  containerId?: string;
  composeProjectId?: string;
  service?: string;
  shell?: string;
};
export type DockerProposalInput = DockerCreateProposalInput | DockerLifecycleProposalInput;

export interface DockerConsoleSession {
  id: string;
  operationId: string;
  containerId: string;
  shell: string;
  expiresAt: string;
  websocketUrl: string;
}

export type DockerSettings = Shared.DockerSettingsRecord;

export async function getDockerSummary(): Promise<DockerSummary> {
  return fetchField("/api/docker/summary", "summary");
}

export async function getDockerRegistries(): Promise<DockerRegistryCredential[]> {
  return fetchField("/api/docker/registries", "registries");
}

export async function createDockerRegistry(
  input: Shared.DockerRegistryCredentialCreateInput
): Promise<DockerRegistryCredential> {
  return fetchField("/api/docker/registries", "registry", jsonRequest("POST", input));
}

export async function updateDockerRegistry(
  id: string,
  input: Shared.DockerRegistryCredentialUpdateInput
): Promise<DockerRegistryCredential> {
  return fetchField(`/api/docker/registries/${encodeURIComponent(id)}`, "registry", jsonRequest("PATCH", input));
}

export async function deleteDockerRegistry(id: string): Promise<void> {
  await fetchEmpty(`/api/docker/registries/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function pullDockerImage(input: Shared.DockerImagePullInput): Promise<Shared.DockerImagePullResult> {
  return fetchField("/api/docker/images/pull", "result", jsonRequest("POST", input));
}

export async function removeDockerImage(input: Shared.DockerImageRemoveInput): Promise<Shared.DockerImageRemoveResult> {
  return fetchField("/api/docker/images/remove", "result", jsonRequest("POST", input));
}

export async function getDockerDaemonConfig(): Promise<Shared.DockerDaemonConfigSnapshot> {
  return fetchField("/api/docker/daemon/config", "config");
}

export class DockerDaemonApiError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly result?: Shared.DockerDaemonConfigUpdateResult
  ) {
    super(message);
    this.name = "DockerDaemonApiError";
  }
}

export async function updateDockerDaemonConfig(
  input: Shared.DockerDaemonConfigUpdateInput
): Promise<Shared.DockerDaemonConfigUpdateResult> {
  const response = await fetch("/api/docker/daemon/config", jsonRequest("PUT", input));
  const body = (await response.json().catch(() => ({}))) as {
    result?: Shared.DockerDaemonConfigUpdateResult;
    error?: string;
  };
  if (!response.ok) {
    throw new DockerDaemonApiError(body.error ?? response.statusText, response.status, body.result);
  }
  if (!body.result) {
    throw new DockerDaemonApiError("Docker daemon update returned no result", 502);
  }
  return body.result;
}

export async function getDockerSettings(): Promise<DockerSettings> {
  return fetchField("/api/settings/docker", "settings");
}

export async function getDockerContainerLogs(containerId: string, tail = 200): Promise<string> {
  const params = new URLSearchParams({
    tail: String(tail)
  });
  return fetchField(`/api/docker/containers/${encodeURIComponent(containerId)}/logs?${params.toString()}`, "logs");
}

export async function getDockerContainerDetails(containerId: string): Promise<DockerContainerDetails> {
  return fetchField(`/api/docker/containers/${encodeURIComponent(containerId)}`, "container");
}

export async function getDockerNetworkDetails(networkId: string): Promise<DockerNetworkDetails> {
  return fetchField(`/api/docker/networks/${encodeURIComponent(networkId)}`, "network");
}

export async function getDockerVolumeDetails(volumeName: string): Promise<DockerVolumeDetails> {
  return fetchField(`/api/docker/volumes/${encodeURIComponent(volumeName)}`, "volume");
}

export async function getDockerComposeApps(): Promise<DockerComposeApp[]> {
  return fetchField("/api/docker/apps", "apps");
}

export async function getDockerHostAccessCatalog(): Promise<DockerHostAccessCatalog> {
  return fetchField("/api/docker/host-access", "hostAccess");
}

export async function getDockerComposeApp(appId: string): Promise<DockerComposeAppDetail> {
  return fetchField(`/api/docker/apps/${encodeURIComponent(appId)}`, "app");
}

export async function validateDockerComposeApp(
  input: Shared.DockerComposeAppValidateInput
): Promise<Shared.DockerComposeAppValidationResult> {
  return fetchField("/api/docker/apps/validate", "validation", jsonRequest("POST", input));
}

export async function createDockerComposeApp(input: Shared.DockerComposeAppCreateInput): Promise<DockerComposeAppDetail> {
  return fetchField("/api/docker/apps", "app", jsonRequest("POST", input));
}

export async function updateDockerComposeApp(
  appId: string,
  input: Shared.DockerComposeAppUpdateInput
): Promise<DockerComposeAppDetail> {
  return fetchField(`/api/docker/apps/${encodeURIComponent(appId)}`, "app", jsonRequest("PUT", input));
}

export async function deleteDockerComposeApp(appId: string, input: Shared.DockerComposeAppDeleteInput): Promise<void> {
  await fetchEmpty(`/api/docker/apps/${encodeURIComponent(appId)}`, jsonRequest("DELETE", input));
}

export async function executeDockerContainerAction(
  containerId: string,
  action: "start" | "stop" | "restart" | "remove"
): Promise<{ action: string; containerId: string }> {
  return fetchJson(`/api/docker/containers/${encodeURIComponent(containerId)}/actions`, jsonRequest("POST", { action }));
}

export async function getDockerOperations(): Promise<DockerOperation[]> {
  return fetchField("/api/docker/operations", "operations");
}

export async function runDockerOperation(input: DockerProposalInput): Promise<DockerProposalResult> {
  return fetchJson("/api/docker/actions", jsonRequest("POST", input));
}

export async function createDockerConsoleSession(operationId: string): Promise<DockerConsoleSession> {
  return fetchField("/api/docker/console-sessions", "consoleSession", jsonRequest("POST", { operationId }));
}

export async function saveDockerSettings(input: Omit<DockerSettings, "updatedAt">): Promise<DockerSettings> {
  return fetchField("/api/settings/docker", "settings", jsonRequest("PATCH", input));
}
