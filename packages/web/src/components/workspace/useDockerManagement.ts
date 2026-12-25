/**
 * [INPUT]: Docker 操作队列和通知回调。
 * [OUTPUT]: 引擎摘要、采样、事件订阅与操作动作。
 * [POS]: 保留控制台审批、后台刷新和操作完成反馈。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  createDockerConsoleSession,
  getDockerSummary,
  executeDockerContainerAction,
  runDockerOperation,
  type DockerConsoleSession,
  type DockerComposeProject,
  type DockerContainer,
  type DockerOperation,
  type DockerSummary,
  type DockerLifecycleProposalInput,
  type DockerDaemonStatus
} from "../../api.js";
import { parseDockerDaemonEvent, reconnectingDockerDaemonStatus } from "../../lib/docker-daemon.js";
import { sortDockerContainers } from "../../lib/docker-inventory.js";
import { toErrorMessage } from "../../lib/format.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";
import { type DockerPressurePoint, dockerPressurePoint, appendPressureSample } from "./docker-presentation.js";
import { useDockerInspection } from "./useDockerInspection.js";

export function useDockerManagement({
  dockerOperations, onNotifyError, onNotifySuccess, onWorkQueuesChanged
}: Pick<WorkspacePaneProps, "dockerOperations" | "onNotifyError" | "onNotifySuccess" | "onWorkQueuesChanged">) {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<DockerSummary | null>(null);
  const [daemonStatus, setDaemonStatus] = useState<DockerDaemonStatus | null>(null);
  const [pressureHistory, setPressureHistory] = useState<DockerPressurePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [consoleSession, setConsoleSession] = useState<DockerConsoleSession | null>(null);
  const containers = sortDockerContainers(summary?.containers ?? []);
  const inspection = useDockerInspection(containers);
  const pendingContainerCreates = dockerOperations.filter((operation) => (
    operation.action === "create" && operation.targetType === "container" &&
    (operation.status === "proposed" || operation.status === "approved")
  ));
  const dockerEnabled = Boolean(summary?.enabled);
  const canUseDocker = dockerEnabled && summary?.engine.status === "ready" && !error;

  useEffect(() => {
    let active = true;
    void loadSummary(() => active);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof EventSource === "undefined") {
      return;
    }
    const source = new EventSource("/api/docker/daemon/events");
    const handleStatus = (event: MessageEvent<string>) => {
      const nextStatus = parseDockerDaemonEvent(event.data);
      if (nextStatus) setDaemonStatus(nextStatus);
    };
    source.addEventListener("docker.daemon.status", handleStatus as EventListener);
    source.onerror = () => setDaemonStatus(reconnectingDockerDaemonStatus());
    return () => {
      source.removeEventListener("docker.daemon.status", handleStatus as EventListener);
      source.close();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const interval = window.setInterval(() => {
      void getDockerSummary()
        .then((nextSummary) => {
          if (!active) {
            return;
          }
          setSummary(nextSummary);
          recordPressureSample(nextSummary);
          setError(null);
        })
        .catch(() => {
          // Keep the last good sample visible when a background refresh is interrupted.
        });
    }, 8000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  async function loadSummary(initialActive?: () => boolean) {
    setLoading(true);
    setError(null);
    try {
      const nextSummary = await getDockerSummary();
      if (initialActive && !initialActive()) return;
      if (initialActive) setDaemonStatus((current) => current ?? nextSummary.daemon);
      setSummary(nextSummary);
      recordPressureSample(nextSummary);
      if (nextSummary.engine.error) {
        onNotifyError(nextSummary.engine.error);
      }
    } catch (nextError) {
      if (initialActive && !initialActive()) return;
      const message = toErrorMessage(nextError);
      setError(message);
      onNotifyError(message);
    } finally {
      if (!initialActive || initialActive()) setLoading(false);
    }
  }

  function refreshSummary() {
    return loadSummary();
  }

  function recordPressureSample(nextSummary: DockerSummary) {
    const sample = dockerPressurePoint(nextSummary);
    if (sample) setPressureHistory((history) => appendPressureSample(history, sample));
  }

  async function runAction<T>(actionId: string, run: () => Promise<T>): Promise<T | null> {
    setPendingAction(actionId);
    setError(null);
    try {
      return await run();
    } catch (nextError) {
      const message = toErrorMessage(nextError);
      setError(message);
      onNotifyError(message);
      return null;
    } finally {
      setPendingAction(null);
    }
  }

  function executeContainerAction(container: DockerContainer, action: "start" | "stop" | "restart" | "remove") {
    return runAction(`${action}:${container.id}`, async () => {
      await executeDockerContainerAction(container.id, action);
      onNotifySuccess(t("workspace.management.docker.actionCompleted"));
      if (action === "remove") inspection.closeContainerDetails();
      await refreshSummary();
    });
  }

  async function requestConsole(container: DockerContainer) {
    const approvedOperation = approvedConsoleOperation(container, dockerOperations);
    if (approvedOperation) {
      await runAction(`console-open:${container.id}`, async () => {
        setConsoleSession(await createDockerConsoleSession(approvedOperation.id));
        await onWorkQueuesChanged();
      });
      return;
    }

    await requestDockerProposal(`console:${container.id}`, {
      action: "console",
      targetType: "console",
      containerId: container.id,
      shell: "/bin/sh"
    });
  }

  async function requestComposeAction(
    project: DockerComposeProject,
    action: "compose_up" | "compose_down" | "compose_pull" | "compose_restart"
  ) {
    return requestDockerProposal(`${action}:${project.id}`, {
      action,
      targetType: "compose_project",
      composeProjectId: project.id
    });
  }

  function requestDockerProposal(actionId: string, input: DockerLifecycleProposalInput) {
    return runAction(actionId, async () => {
      const result = await runDockerOperation(input);
      onNotifySuccess(t("workspace.management.docker.actionCompleted"));
      await onWorkQueuesChanged();
      return result;
    });
  }

  return {
    summary, daemonStatus, pressureHistory, loading, error, pendingAction, containers, pendingContainerCreates,
    dockerEnabled, canUseDocker, refreshSummary, executeContainerAction, requestComposeAction,
    inspection, requestConsole, consoleSession, closeConsole: () => setConsoleSession(null)
  };
}

export function approvedConsoleOperation(container: DockerContainer, operations: DockerOperation[]): DockerOperation | null {
  return (
    operations.find(
      (operation) =>
        operation.action === "console" &&
        operation.status === "approved" &&
        operation.targetId === container.id
    ) ?? null
  );
}
