/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 会话、消息、任务和审批，保留输入与决策的独立请求。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { createClientId } from "../../lib/client-id.js";
import { fetchEmpty, fetchField, fetchJson, jsonRequest } from "./http.js";

export interface Session {
  id: string;
  kind?: "chat" | "voice";
  contextGeneration?: number;
  currentPath: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SessionSummary extends Session {
  createdAt: string;
  updatedAt: string;
  firstMessage: string | null;
  lastMessage: string | null;
  pendingApprovalCount: number;
  activeJob?: Job | null;
}

export interface TranscriptMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sequence: number | null;
  turnSequence: number | null;
  streaming?: boolean;
}

type PersistedTranscriptMessage = Omit<TranscriptMessage, "sequence" | "turnSequence"> & {
  sequence: number;
  turnSequence: number;
};

export interface SessionTranscriptSnapshot {
  session?: Session;
  transcript: PersistedTranscriptMessage[];
  lastEventId: number;
  activeJob: Job | null;
  liveEvents: AgentEvent[];
}

export interface Job {
  id: string;
  sessionId: string;
  messageId: string;
  status: Shared.JobStatus;
  capabilityInteraction?: "approval" | "input_required" | "automatic";
}

export type JobStatus = Shared.JobStatus;

export interface AgentMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  createdAt: string;
}

export interface FileOperationProposal {
  operation: string;
  storagePoolId: string;
  sourcePath?: string;
  targetPath?: string;
  tag?: string;
  trashEntryId?: string;
  risk: "low" | "medium" | "high";
  reversible: boolean;
  summary: string;
}

export interface PiToolCallApproval {
  toolCallId: string;
  toolName: "read" | "bash" | "edit" | "write" | "grep" | "find" | "ls";
  args: Record<string, unknown>;
  cwd: string;
  risk: "low" | "medium" | "high";
  summary: string;
}

export type DockerOperationProposal = Shared.DockerOperationProposal;
export type VmOperationProposal = Shared.VmOperationProposal;
export type ShareOperationProposal = Shared.ShareOperationProposal;
export type StorageOperationProposal = Shared.StorageOperationProposal;

export interface CapabilityApproval {
  interaction?: "approval" | "input_required";
  id: string;
  runId: string;
  status: "pending";
  proposal: Record<string, unknown>;
  risk: "low" | "medium" | "high" | "critical";
  revision: number;
  requiresConfirmation: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  sessionId: string;
  jobId: string;
  client: {
    id: string;
    name: string;
    kind: "pi" | "local" | "lan";
    tokenPrefix: string;
  } | null;
  run: {
    id: string;
    capabilityId: string;
    state: string;
    subjectId: string;
    subjectKind: "pi" | "local" | "lan" | "system";
    input: unknown;
    revision: number;
    createdAt: string;
  };
}

export interface ApprovalQueue {
  capabilityApprovals: CapabilityApproval[];
}

export interface AgentEvent {
  schemaVersion?: 1;
  id: number;
  sessionId: string;
  jobId: string | null;
  type: string;
  audience: "chat" | "notification";
  transcriptSequence: number | null;
  transcriptTurnSequence: number | null;
  source?: string;
  sourceId?: string | null;
  runId: string;
  sequence: number;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type AgentSessionCommandType =
  | "steer"
  | "follow_up"
  | "abort"
  | "compact"
  | "set_model"
  | "set_thinking_level"
  | "stats";

export interface AgentSessionCommand {
  id: string;
  idempotencyKey: string;
  sessionId: string;
  jobId: string | null;
  type: AgentSessionCommandType | "prompt";
  payload: Record<string, unknown>;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  result: unknown;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentToolActivity {
  id: string;
  runId: string;
  name: string;
  status: "running" | "completed" | "failed";
}

export async function getSessions(): Promise<SessionSummary[]> {
  return fetchField("/api/sessions", "sessions");
}

export async function createSession(currentPath: string): Promise<Session> {
  return fetchField("/api/sessions", "session", jsonRequest("POST", { path: currentPath }));
}

export async function updateSessionPath(sessionId: string, currentPath: string): Promise<Session> {
  return fetchField(`/api/sessions/${sessionId}`, "session", jsonRequest("PATCH", {
    path: currentPath
  }));
}

export async function deleteSession(sessionId: string): Promise<void> {
  await fetchEmpty(`/api/sessions/${sessionId}`, { method: "DELETE" });
}

export async function getTranscript(sessionId: string): Promise<SessionTranscriptSnapshot> {
  return fetchJson(`/api/sessions/${sessionId}/transcript`);
}

export async function getApprovals(sessionId: string): Promise<ApprovalQueue> {
  return fetchJson(`/api/approvals?sessionId=${encodeURIComponent(sessionId)}`);
}

export async function decideCapabilityApproval(
  approval: Pick<CapabilityApproval, "id" | "revision" | "sessionId" | "interaction">,
  decision: "approved" | "rejected",
  options: { confirmed?: boolean; secretInput?: Record<string, string> } = {}
): Promise<void> {
  const inputOnly = approval.interaction === "input_required" && decision === "approved";
  await fetchEmpty(`/api/capability-approvals/${encodeURIComponent(approval.id)}/${inputOnly ? "input" : "decision"}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sessionId: approval.sessionId,
      ...(inputOnly ? {} : { decision, confirmed: options.confirmed === true }),
      expectedRevision: approval.revision,
      ...(options.secretInput ? { secretInput: options.secretInput } : {})
    })
  });
}

export async function sendMessage(
  sessionId: string,
  content: string,
  path?: string
): Promise<{ job: Job; transcriptMessage: TranscriptMessage }> {
  const body = await fetchJson<{
    job: Job;
    transcriptMessage?: PersistedTranscriptMessage;
  }>(`/api/sessions/${sessionId}/messages`, jsonRequest("POST", { content, ...(path ? { path } : {}) }));
  if (!body.transcriptMessage) throw new Error("Message response did not include a transcript message");
  return { job: body.job, transcriptMessage: body.transcriptMessage };
}

export async function sendAgentSessionCommand(
  sessionId: string,
  type: AgentSessionCommandType,
  payload: Record<string, unknown> = {}
): Promise<AgentSessionCommand> {
  return fetchField(`/api/sessions/${sessionId}/commands`, "command", jsonRequest("POST", {
    type,
    payload,
    idempotencyKey: createClientId()
  }));
}

export async function retryAgentJob(
  jobId: string
): Promise<{ job: Job; transcriptMessage: TranscriptMessage }> {
  return fetchJson(`/api/jobs/${jobId}/retry`, jsonRequest("POST", { idempotencyKey: createClientId() }));
}

export async function cancelJob(jobId: string): Promise<void> {
  await fetchEmpty(`/api/jobs/${jobId}/cancel`, { method: "POST" });
}
