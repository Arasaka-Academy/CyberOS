/**
 * [INPUT]: 虚拟机操作队列和通知回调。
 * [OUTPUT]: 宿主摘要、权限、实例操作和控制台会话。
 * [POS]: 管理关机后的延迟刷新和操作反馈。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { executeVmOperation, type VmActionResult, type VmConsoleSession, getVmSummary, type VmSummary } from "../../api.js";
import { toErrorMessage } from "../../lib/format.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";

type VmRequestInput = Parameters<typeof executeVmOperation>[0];

export function useVmManagement({
  vmOperations, onWorkQueuesChanged, onNotifyError, onNotifySuccess
}: Pick<WorkspacePaneProps, "vmOperations" | "onWorkQueuesChanged" | "onNotifyError" | "onNotifySuccess">) {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<VmSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [consoleSession, setConsoleSession] = useState<VmConsoleSession | null>(null);
  const host = summary?.host;
  const vmDisabled = summary?.enabled === false || host?.status === "disabled";
  const canMutate = host?.status === "ready" && !loading;
  const canConsole = (host?.status === "ready" || host?.status === "degraded") && !loading;

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setSummary(await getVmSummary());
    } catch (nextError) {
      const message = toErrorMessage(nextError);
      setError(message);
      onNotifyError(message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    const latestOperation = vmOperations[0];
    if (!latestOperation) return;
    void refresh();
    if (latestOperation.action !== "shutdown" || latestOperation.status !== "applied") return;
    const timers = [2_500, 7_500, 20_000].map((delay) => window.setTimeout(() => void refresh(), delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [vmOperations[0]?.updatedAt]);

  async function request(
    action: VmRequestInput["action"], domainName: string, extra: Partial<VmRequestInput> = {}
  ): Promise<VmActionResult | null> {
    setPendingAction(`${action}:${domainName}`);
    try {
      const result = await executeVmOperation({ action, domainName, ...extra });
      onNotifySuccess(t(action === "create" ? "workspace.management.virtualMachines.created" : "workspace.management.virtualMachines.actionCompleted"));
      await Promise.all([onWorkQueuesChanged(), refresh()]);
      return result;
    } catch (nextError) {
      onNotifyError(toErrorMessage(nextError));
      return null;
    } finally {
      setPendingAction(null);
    }
  }

  async function requestConsole(vm: VmSummary["instances"][number]) {
    const domainName = vm.name;
    if (!canConsole) {
      onNotifyError(host?.issues?.[0] ?? t("workspace.management.virtualMachines.unavailableDetail"));
      return;
    }
    const result = await request("console", domainName);
    if (result?.consoleSession) setConsoleSession(result.consoleSession);
  }

  return {
    summary, loading, error, pendingAction, host, vmDisabled, canMutate, canConsole,
    refresh, request, requestConsole, consoleSession, closeConsole: () => setConsoleSession(null)
  };
}
