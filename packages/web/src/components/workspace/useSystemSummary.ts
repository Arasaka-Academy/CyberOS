/**
 * [INPUT]: 网络或存储摘要请求和错误回调。
 * [OUTPUT]: 摘要、加载状态、刷新及诊断提示。
 * [POS]: 两类系统面板复用首次加载、手动刷新和重复告警抑制。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { NetworkSummary, StorageSummary } from "../../api.js";
import { toErrorMessage } from "../../lib/format.js";

type SystemSummary = NetworkSummary | StorageSummary;

export function useSystemSummary<Summary extends SystemSummary>(
  panel: "network" | "storage",
  load: () => Promise<Summary>,
  onNotifyError: (message: string | null) => void
) {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reportedIssueSignature = useRef<string | null>(null);

  async function refreshSummary(isActive = () => true) {
    setLoading(true);
    setError(null);
    try {
      const nextSummary = await load();
      if (!isActive()) return;
      setSummary(nextSummary);
      notifySummaryIssues(
        nextSummary.issues,
        t(`workspace.management.${panel}.issuesWarning`),
        onNotifyError,
        reportedIssueSignature
      );
    } catch (nextError) {
      if (!isActive()) return;
      setError(toErrorMessage(nextError));
      onNotifyError(t(`workspace.management.${panel}.loadError`));
    } finally {
      if (isActive()) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void refreshSummary(() => active);
    return () => { active = false; };
  }, []);

  const state = loading ? "loading"
    : error || !summary || summary.status === "unavailable" ? "unavailable"
    : summary.status === "partial" ? "partial" : "ready";
  const { tone, labelKey, detailKey } = summaryStates[state];
  return {
    summary, setSummary, error, setError, loading, refreshSummary: () => refreshSummary(),
    tone,
    label: t(labelKey),
    detail: t(`workspace.management.${panel}.${detailKey}`),
    diagnostic: systemDiagnosticTitle(error, summary?.issues)
  };
}

const summaryStates = {
  loading: { tone: "neutral", labelKey: "common.states.loading", detailKey: "loading" },
  unavailable: { tone: "offline", labelKey: "common.states.unavailable", detailKey: "unavailableDetail" },
  partial: { tone: "warning", labelKey: "workspace.management.states.attention", detailKey: "partialDetail" },
  ready: { tone: "ready", labelKey: "workspace.management.states.ready", detailKey: "readyDetail" }
} as const;

function notifySummaryIssues(
  issues: Array<{ source: string; message: string }>,
  notificationMessage: string,
  onNotifyError: (message: string | null) => void,
  reportedIssueSignature: { current: string | null }
): void {
  const signature = issues.map((issue) => `${issue.source}:${issue.message}`).join("\u0000");
  if (!signature) {
    reportedIssueSignature.current = null;
    return;
  }
  if (reportedIssueSignature.current === signature) {
    return;
  }
  reportedIssueSignature.current = signature;
  onNotifyError(notificationMessage);
}

function systemDiagnosticTitle(
  error: string | null,
  issues: Array<{ source: string; message: string }> | undefined
): string | undefined {
  if (error) {
    return error;
  }

  const detail = issues
    ?.slice(0, 3)
    .map((issue) => `${issue.source}: ${issue.message}`)
    .join(" · ");
  return detail || undefined;
}
