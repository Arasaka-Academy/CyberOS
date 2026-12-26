/**
 * [INPUT]: 共享契约与同源 HTTP 接口。
 * [OUTPUT]: 监控指标、告警及已读同步、联系人、值班和路由策略。
 * [POS]: Web API 领域客户端。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type * as Shared from "@cyberos/shared";
import { fetchEmpty, fetchField, fetchJson, jsonRequest, sharedRead } from "./http.js";
import { notificationRevision, notificationWrite } from "./notifications-api.js";

export type MonitoringCatalog = Shared.MonitoringCatalogResponse;
export type MonitoringOverview = Shared.MonitoringOverviewResponse;
export type MonitoringQueryRequest = Shared.MonitoringQueryRequest;
export type MonitoringQueryResponse = Shared.MonitoringQueryResponse;
export type MonitoringStreamEvent = Shared.MonitoringStreamEvent;
export type MonitoringAlertRule = Shared.MonitoringAlertRule;
export type MonitoringAlertRuleInput = Shared.MonitoringAlertRuleInput;
export type MonitoringAlertIncident = Shared.MonitoringAlertIncident;
export type MonitoringAlertIncidentEvent = Shared.MonitoringAlertIncidentEvent;
export type MonitoringAlertIncidentDetail = Shared.MonitoringAlertIncidentDetail;
export type MonitoringAlertSilence = Shared.MonitoringAlertSilence;
export type MonitoringAlertSilenceInput = Shared.MonitoringAlertSilenceInput;
export type MonitoringAlertContact = Shared.MonitoringAlertContact;
export type MonitoringAlertContactInput = Shared.MonitoringAlertContactInput;
export type MonitoringAlertContactGroup = Shared.MonitoringAlertContactGroup;
export type MonitoringAlertContactGroupInput = Shared.MonitoringAlertContactGroupInput;
export type MonitoringOncallSchedule = Shared.MonitoringOncallSchedule;
export type MonitoringOncallScheduleInput = Shared.MonitoringOncallScheduleInput;
export type MonitoringOncallOverride = Shared.MonitoringOncallOverride;
export type MonitoringEscalationPolicy = Shared.MonitoringEscalationPolicy;
export type MonitoringEscalationPolicyInput = Shared.MonitoringEscalationPolicyInput;
export type MonitoringSmtpSettings = Shared.MonitoringSmtpSettings;
export type MonitoringSmtpSettingsInput = Shared.MonitoringSmtpSettingsInput;
export type MonitoringHealthRouting = Shared.MonitoringHealthRouting;
export type MonitoringAlertDelivery = Shared.MonitoringAlertDelivery;
export type MonitoringAlertSummary = Shared.MonitoringAlertSummary;
export type MonitoringSettings = Shared.MonitoringSettingsRecord;

const readIncidents = sharedRead<MonitoringAlertIncident[]>(url => fetchField(url, "incidents"));

export async function getMonitoringOverview(): Promise<MonitoringOverview> {
  return fetchJson("/api/monitoring/overview");
}

export async function getMonitoringCatalog(): Promise<MonitoringCatalog> {
  return fetchJson("/api/monitoring/catalog");
}

export async function queryMonitoringMetrics(input: MonitoringQueryRequest): Promise<MonitoringQueryResponse> {
  return fetchJson("/api/monitoring/query", jsonRequest("POST", input));
}

export async function getMonitoringAlertSummary(): Promise<MonitoringAlertSummary> {
  return fetchField("/api/monitoring/alerts/summary", "summary");
}

export async function getMonitoringAlertRules(): Promise<MonitoringAlertRule[]> {
  return fetchField("/api/monitoring/alerts/rules", "rules");
}

export async function createMonitoringAlertRule(input: MonitoringAlertRuleInput): Promise<MonitoringAlertRule> {
  return fetchField("/api/monitoring/alerts/rules", "rule", jsonRequest("POST", input));
}

export async function updateMonitoringAlertRule(rule: MonitoringAlertRule): Promise<MonitoringAlertRule> {
  const { id, revision, builtin: _builtin, deletedAt: _deletedAt, createdAt: _createdAt,
    updatedAt: _updatedAt, evaluationError: _evaluationError,
    lastEvaluatedAt: _lastEvaluatedAt, ...input } = rule;
  return fetchField(
    `/api/monitoring/alerts/rules/${encodeURIComponent(id)}`,
    "rule",
    jsonRequest("PATCH", { expectedRevision: revision, rule: input })
  );
}

function deleteAlertResource(
  resource: "rules" | "silences" | "contacts" | "groups" | "schedules" | "overrides" | "policies",
  id: string,
  revision: number
): Promise<void> {
  const url = `/api/monitoring/alerts/${resource}/${encodeURIComponent(id)}?expectedRevision=${revision}`;
  return fetchEmpty(url, { method: "DELETE" });
}

export async function deleteMonitoringAlertRule(id: string, revision: number): Promise<void> {
  await deleteAlertResource("rules", id, revision);
}

export async function getMonitoringAlertIncidents(
  status?: "firing" | "resolved",
  groupHealthEpisodes = false
): Promise<MonitoringAlertIncident[]> {
  const params = new URLSearchParams({ limit: "200" });
  if (status) params.set("status", status);
  if (groupHealthEpisodes) params.set("groupHealth", "true");
  return readIncidents(`/api/monitoring/alerts/incidents?${params}`, notificationRevision());
}

export async function getMonitoringAlertIncident(id: string): Promise<MonitoringAlertIncidentDetail> {
  return fetchJson(`/api/monitoring/alerts/incidents/${encodeURIComponent(id)}`);
}

export async function readMonitoringAlertIncident(id: string): Promise<MonitoringAlertIncident> {
  return alertIncidentAction(id, "read");
}

export async function readAllMonitoringAlertIncidents(): Promise<number> {
  return notificationWrite(fetchField("/api/monitoring/alerts/incidents/read-all", "updated", { method: "POST" }));
}

export async function acknowledgeMonitoringAlertIncident(id: string): Promise<MonitoringAlertIncident> {
  return alertIncidentAction(id, "acknowledge");
}

async function alertIncidentAction(id: string, action: "read" | "acknowledge"): Promise<MonitoringAlertIncident> {
  return notificationWrite(fetchField(
    `/api/monitoring/alerts/incidents/${encodeURIComponent(id)}/${action}`,
    "incident",
    { method: "POST" }
  ));
}

export async function getMonitoringAlertSilences(): Promise<MonitoringAlertSilence[]> {
  return fetchField("/api/monitoring/alerts/silences", "silences");
}

export async function createMonitoringAlertSilence(input: MonitoringAlertSilenceInput): Promise<MonitoringAlertSilence> {
  return fetchField("/api/monitoring/alerts/silences", "silence", jsonRequest("POST", input));
}

export async function deleteMonitoringAlertSilence(id: string, revision: number): Promise<void> {
  await deleteAlertResource("silences", id, revision);
}

export async function getMonitoringAlertContacts(): Promise<MonitoringAlertContact[]> {
  return fetchField("/api/monitoring/alerts/contacts", "contacts");
}

export async function createMonitoringAlertContact(input: MonitoringAlertContactInput): Promise<MonitoringAlertContact> {
  return fetchField("/api/monitoring/alerts/contacts", "contact", jsonRequest("POST", input));
}

export async function updateMonitoringAlertContact(contact: MonitoringAlertContact): Promise<MonitoringAlertContact> {
  return fetchField(`/api/monitoring/alerts/contacts/${encodeURIComponent(contact.id)}`, "contact", jsonRequest("PATCH", {
    expectedRevision: contact.revision,
    contact: { name: contact.name, email: contact.email, enabled: contact.enabled }
  }));
}

export async function deleteMonitoringAlertContact(id: string, revision: number): Promise<void> {
  await deleteAlertResource("contacts", id, revision);
}

export async function getMonitoringAlertGroups(): Promise<MonitoringAlertContactGroup[]> {
  return fetchField("/api/monitoring/alerts/groups", "groups");
}

export async function saveMonitoringAlertGroup(
  group: MonitoringAlertContactGroupInput & { id?: string; revision?: number }
): Promise<MonitoringAlertContactGroup> {
  const url = group.id ? `/api/monitoring/alerts/groups/${encodeURIComponent(group.id)}` : "/api/monitoring/alerts/groups";
  const init = group.id
    ? jsonRequest("PATCH", { expectedRevision: group.revision, group: { name: group.name, contactIds: group.contactIds } })
    : jsonRequest("POST", { name: group.name, contactIds: group.contactIds });
  return fetchField(url, "group", init);
}

export async function deleteMonitoringAlertGroup(id: string, revision: number): Promise<void> {
  await deleteAlertResource("groups", id, revision);
}

export async function getMonitoringOncallSchedules(): Promise<MonitoringOncallSchedule[]> {
  return fetchField("/api/monitoring/alerts/schedules", "schedules");
}

export async function saveMonitoringOncallSchedule(
  schedule: MonitoringOncallScheduleInput & { id?: string; revision?: number }
): Promise<MonitoringOncallSchedule> {
  const url = schedule.id ? `/api/monitoring/alerts/schedules/${encodeURIComponent(schedule.id)}` : "/api/monitoring/alerts/schedules";
  const payload = {
    name: schedule.name,
    timezone: schedule.timezone,
    handoffWeekday: schedule.handoffWeekday,
    handoffTime: schedule.handoffTime,
    anchorDate: schedule.anchorDate,
    contactIds: schedule.contactIds
  };
  const init = schedule.id
    ? jsonRequest("PATCH", { expectedRevision: schedule.revision, schedule: payload })
    : jsonRequest("POST", payload);
  return fetchField(url, "schedule", init);
}

export async function deleteMonitoringOncallSchedule(id: string, revision: number): Promise<void> {
  await deleteAlertResource("schedules", id, revision);
}

export async function createMonitoringOncallOverride(
  scheduleId: string,
  input: Omit<MonitoringOncallOverride, "id" | "scheduleId" | "revision" | "createdAt" | "updatedAt">
): Promise<MonitoringOncallOverride> {
  return fetchField(
    `/api/monitoring/alerts/schedules/${encodeURIComponent(scheduleId)}/overrides`,
    "override",
    jsonRequest("POST", input)
  );
}

export async function deleteMonitoringOncallOverride(id: string, revision: number): Promise<void> {
  await deleteAlertResource("overrides", id, revision);
}

export async function getMonitoringEscalationPolicies(): Promise<MonitoringEscalationPolicy[]> {
  return fetchField("/api/monitoring/alerts/policies", "policies");
}

export async function saveMonitoringEscalationPolicy(
  policy: MonitoringEscalationPolicyInput & { id?: string; revision?: number }
): Promise<MonitoringEscalationPolicy> {
  const url = policy.id ? `/api/monitoring/alerts/policies/${encodeURIComponent(policy.id)}` : "/api/monitoring/alerts/policies";
  const payload = { name: policy.name, enabled: policy.enabled, stages: policy.stages };
  const init = policy.id
    ? jsonRequest("PATCH", { expectedRevision: policy.revision, policy: payload })
    : jsonRequest("POST", payload);
  return fetchField(url, "policy", init);
}

export async function deleteMonitoringEscalationPolicy(id: string, revision: number): Promise<void> {
  await deleteAlertResource("policies", id, revision);
}

export async function getMonitoringSmtpSettings(): Promise<MonitoringSmtpSettings> {
  return fetchField("/api/monitoring/alerts/smtp", "smtp");
}

export async function saveMonitoringSmtpSettings(
  expectedRevision: number,
  smtp: MonitoringSmtpSettingsInput
): Promise<MonitoringSmtpSettings> {
  return fetchField("/api/monitoring/alerts/smtp", "smtp", jsonRequest("PATCH", { expectedRevision, smtp }));
}

export async function testMonitoringEmail(recipient: string): Promise<string> {
  return fetchField("/api/monitoring/alerts/test-email", "deliveryId", jsonRequest("POST", { recipient }));
}

export async function getMonitoringAlertDelivery(id: string): Promise<MonitoringAlertDelivery> {
  return fetchField(`/api/monitoring/alerts/deliveries/${encodeURIComponent(id)}`, "delivery");
}

export async function getMonitoringHealthRouting(): Promise<MonitoringHealthRouting> {
  return fetchField("/api/monitoring/alerts/health-routing", "routing");
}

export async function saveMonitoringHealthRouting(
  routing: MonitoringHealthRouting
): Promise<MonitoringHealthRouting> {
  return fetchField("/api/monitoring/alerts/health-routing", "routing", jsonRequest("PATCH", {
    expectedRevision: routing.revision,
    routing: { warningPolicyId: routing.warningPolicyId, criticalPolicyId: routing.criticalPolicyId }
  }));
}

export async function getMonitoringSettings(): Promise<MonitoringSettings> {
  return fetchField("/api/settings/monitoring", "settings");
}

export async function updateMonitoringSettings(
  input: Partial<Omit<MonitoringSettings, "updatedAt">>
): Promise<MonitoringSettings> {
  return fetchField("/api/settings/monitoring", "settings", jsonRequest("PATCH", input));
}
