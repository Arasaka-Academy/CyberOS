/**
 * [INPUT]: Compose 项目和操作状态。
 * [OUTPUT]: 项目清单和编辑、部署、拉取、重启、停止、删除入口。
 * [POS]: 操作执行交给 Docker 运行逻辑。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, EmptyState, SectionHeader } from "@cyberos/ui";
import { LoaderCircle, Pencil, Play, Plus, Power, RefreshCw, RotateCw, Trash2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DockerComposeProject } from "../../api.js";
import { dockerEmptyState } from "./docker-presentation.js";
import { type StatusTone, type Translate, workloadStatusIcon } from "./ManagementWidgets.js";
import { PanelHeaderAction } from "./PanelHeader.js";
import type { useDockerManagement } from "./useDockerManagement.js";

export interface ComposeDialogState {
  app: DockerComposeProject | null;
  deleteInitially: boolean;
}

export function DockerComposeInventory({
  composeProjects, pendingAction, canUseDocker, dockerEnabled, loading, setComposeDialog, requestComposeAction
}: {
  composeProjects: DockerComposeProject[];
  pendingAction: string | null;
  canUseDocker: boolean;
  dockerEnabled: boolean;
  loading: boolean;
  setComposeDialog: (dialog: ComposeDialogState) => void;
  requestComposeAction: ReturnType<typeof useDockerManagement>["requestComposeAction"];
}) {
  const { t } = useTranslation();
  return (
    <section className="management-section docker-compose-section">
      <SectionHeader className="management-section-header"
        title={t("workspace.management.docker.composeTitle")}
        description={t("workspace.management.docker.composeDescription")}
        actions={(
          <PanelHeaderAction
            label={t("workspace.management.docker.apps.createAction")}
            type="button"
            onClick={() => setComposeDialog({ app: null, deleteInitially: false })}
            disabled={Boolean(pendingAction)}
          >
            <Plus aria-hidden="true" size={17} />
          </PanelHeaderAction>
        )}
      />
      <div className="management-workload-list">
        {composeProjects.length ? (
          composeProjects.map((project) => (
            <article key={project.id} className="management-workload management-workload-docker">
              {workloadStatusIcon(composeTone(project))}
              <div>
                <strong>{project.name}</strong>
                <span>{project.services.join(", ") || project.managedPath}</span>
              </div>
              <em data-state={composeTone(project)}>{composeStatusLabel(project, t)}</em>
              <div className="management-action-cluster">
                <ActionIconButton
                  label={t("workspace.management.docker.apps.editAction")}
                  disabled={Boolean(pendingAction)}
                  Icon={Pencil}
                  onClick={() => setComposeDialog({ app: project, deleteInitially: false })}
                />
                {renderComposeButton(project, "compose_up", Play, t("workspace.management.actions.deploy"))}
                {renderComposeButton(project, "compose_pull", RefreshCw, t("workspace.management.actions.pull"))}
                {renderComposeButton(project, "compose_restart", RotateCw, t("workspace.management.actions.restart"))}
                {renderComposeButton(project, "compose_down", Power, t("workspace.management.actions.stop"))}
                <ActionIconButton
                  label={t("workspace.management.docker.apps.deleteAction")}
                  disabled={Boolean(pendingAction)}
                  Icon={Trash2}
                  danger
                  onClick={() => setComposeDialog({ app: project, deleteInitially: true })}
                />
              </div>
            </article>
          ))
        ) : (
          <EmptyState className="management-empty">{dockerEmptyState(dockerEnabled, loading, t, "compose")}</EmptyState>
        )}
      </div>
    </section>
  );

  function renderComposeButton(
    project: DockerComposeProject,
    action: "compose_up" | "compose_down" | "compose_pull" | "compose_restart",
    Icon: LucideIcon,
    label: string
  ) {
    return (
      <ActionIconButton
        label={label}
        disabled={!canUseDocker || Boolean(pendingAction)}
        pending={pendingAction === `${action}:${project.id}`}
        Icon={Icon}
        danger={action === "compose_down"}
        onClick={() => requestComposeAction(project, action)}
      />
    );
  }
}

function ActionIconButton({
  label,
  disabled,
  pending,
  Icon,
  danger,
  onClick
}: {
  label: string;
  disabled?: boolean;
  pending?: boolean;
  Icon: LucideIcon;
  danger?: boolean;
  onClick: () => void | Promise<unknown>;
}) {
  const ButtonIcon = pending ? LoaderCircle : Icon;
  return (
    <UiButton variant={danger ? "danger" : "ghost"} iconOnly
      type="button"
      className={danger ? "management-icon-action is-danger" : "management-icon-action"}
      disabled={disabled}
      aria-busy={pending || undefined}
      data-tooltip={label}
      aria-label={label}
      onClick={() => void onClick()}
    >
      <ButtonIcon className={pending ? "spin" : undefined} aria-hidden="true" size={13} />
    </UiButton>
  );
}

function composeTone(project: DockerComposeProject): StatusTone {
  if (project.hostAccessState === "needs_repair") return "offline";
  if (project.hostAccessState === "pending_apply") return "warning";
  if (project.hostAccessState === "active") return "ready";
  if (project.needsDeploy) {
    return "warning";
  }
  if (project.status === "running") {
    return "ready";
  }
  if (project.status === "partial") {
    return "warning";
  }
  if (project.status === "stopped") {
    return "offline";
  }
  return "neutral";
}

function composeStatusLabel(project: DockerComposeProject, t: Translate): string {
  if (project.hostAccessState === "pending_apply") return String(t("workspace.management.docker.apps.hostAccessPending"));
  if (project.hostAccessState === "active") return String(t("workspace.management.docker.apps.hostAccessActive"));
  if (project.hostAccessState === "needs_repair") return String(t("workspace.management.docker.apps.hostAccessRepair"));
  if (project.needsDeploy) {
    return String(t("workspace.management.docker.apps.needsDeploy"));
  }
  if (project.status === "configured") {
    return String(t("workspace.management.states.staged"));
  }
  if (project.status === "partial") {
    return String(t("workspace.management.states.attention"));
  }
  if (project.status === "stopped") {
    return String(t("workspace.management.states.stopped"));
  }
  return String(t("workspace.management.states.running"));
}
