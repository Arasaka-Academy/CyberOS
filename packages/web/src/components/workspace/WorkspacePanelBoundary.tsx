/**
 * [INPUT]: 当前面板、可见性和面板内容。
 * [OUTPUT]: 隔离加载失败并提供重载操作。
 * [POS]: 按面板重置错误状态，复用面板名称与图标。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button, EmptyState } from "@cyberos/ui";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Component, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { WorkspacePanelId } from "../../config/workspace-panels.js";
import { workspaceApp } from "../../mobile/apps.js";
import { PanelHeader } from "./PanelHeader.js";

interface PanelBoundaryProps {
  panel: WorkspacePanelId;
  active?: boolean;
  children: ReactNode;
}

interface PanelBoundaryState {
  panel: WorkspacePanelId;
  failed: boolean;
}

export class WorkspacePanelBoundary extends Component<PanelBoundaryProps, PanelBoundaryState> {
  state: PanelBoundaryState = { panel: this.props.panel, failed: false };

  static getDerivedStateFromProps(props: PanelBoundaryProps, state: PanelBoundaryState) {
    return props.panel !== state.panel ? { panel: props.panel, failed: false } : null;
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return this.props.active === false ? null : <PanelLoadError panel={this.props.panel} />;
  }
}

function PanelLoadError({ panel }: { panel: WorkspacePanelId }) {
  const { t } = useTranslation();
  const { Icon, labelKey } = workspaceApp(panel);
  return <section className="workspace-management" data-panel-error={panel}>
    <PanelHeader icon={<Icon size={20} aria-hidden="true" />} title={t(labelKey)} subtitle={null} actions={null} />
    <div className="management-body">
      <EmptyState role="alert" icon={<AlertTriangle size={24} aria-hidden="true" />}
        title={t("workspace.loading.panelFailed")}
        description={t("workspace.loading.panelFailedDescription")}
        actions={<Button variant="secondary" type="button" onClick={() => window.location.reload()}>
          <RefreshCw size={16} aria-hidden="true" />{t("workspace.loading.reloadPage")}
        </Button>}
      />
    </div>
  </section>;
}
