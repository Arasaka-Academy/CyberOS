/**
 * [INPUT]: 应用工作区状态、当前面板与跨区域动作。
 * [OUTPUT]: 工作区外壳、面板宿主和常驻文件交互。
 * [POS]: 协调移动端可见性、面板切换和终端首次挂载。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { WorkspacePanelId } from "../../config/workspace-panels.js";
import { useMobileNavigation } from "../../mobile/MobileNavigation.js";
import { FileRowActionMenu } from "./WorkspaceFileActions.js";
import { WorkspaceFilesPanel } from "./WorkspaceFilesPanel.js";
import { WorkspacePanelHost } from "./WorkspacePanelHost.js";
import { WorkspacePanelRail } from "./WorkspacePanelRail.js";
import type { WorkspacePaneProps } from "./WorkspacePaneTypes.js";
import { useWorkspaceFiles } from "./useWorkspaceFiles.js";

export { defaultWorkspaceSearchOptions, hasWorkspaceSearchFilters, type WorkspaceSearchOptions } from "../../lib/workspace-search.js";
export type { FileStoragePoolOption } from "./WorkspaceFileControls.js";
export { storagePoolRootDepth } from "./WorkspaceFileList.js";

export function WorkspacePane(props: WorkspacePaneProps) {
  const { active, activePanel, filesPanelActivationId, onPanelChange, onInsertWorkspacePath } = props;
  const { t } = useTranslation();
  const compactLayout = useMobileNavigation()?.compact ?? false;
  const workspaceVisible = active || !compactLayout;
  const [terminalMounted, setTerminalMounted] = useState(activePanel === "terminal");
  const files = useWorkspaceFiles(props, compactLayout);

  useEffect(() => {
    if (activePanel === "terminal") setTerminalMounted(true);
  }, [activePanel]);

  useEffect(() => {
    if (filesPanelActivationId > 0) {
      onPanelChange("files");
    }
  }, [filesPanelActivationId]);

  function selectPanel(panel: WorkspacePanelId) {
    if (panel === "terminal") setTerminalMounted(true);
    files.clearFileInteraction();
    onPanelChange(panel);
  }

  return (
    <section
      className={`workspace-pane ${active ? "is-mobile-active" : ""}`}
      aria-label={t("workspace.label")}
      aria-hidden={!workspaceVisible}
      inert={!workspaceVisible ? true : undefined}
    >
      {files.transfers.inputs}
      <div className="workspace-shell">
        <WorkspacePanelHost
          panels={props}
          visible={workspaceVisible}
          keepTerminal={terminalMounted && (!compactLayout || (activePanel === "terminal" && workspaceVisible))}
          onSelect={selectPanel}
        >
          <WorkspaceFilesPanel workspace={props} files={files} onOpenStorage={() => selectPanel("storage")} />
        </WorkspacePanelHost>
        <WorkspacePanelRail activePanel={activePanel} onSelect={selectPanel} />
      </div>
      <FileRowActionMenu files={files} onInsertWorkspacePath={onInsertWorkspacePath} />
      {files.actions.dialogs}
    </section>
  );
}
