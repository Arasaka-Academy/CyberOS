/**
 * [INPUT]: 当前面板和切换回调。
 * [OUTPUT]: 右侧导航轨、当前项标记和本地化标签。
 * [POS]: 工作区桌面导航，面板选择交由外壳处理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button } from "@cyberos/ui";
import { useTranslation } from "react-i18next";
import type { WorkspacePanelId } from "../../config/workspace-panels.js";
import { WORKSPACE_APPS } from "../../mobile/apps.js";

export function WorkspacePanelRail({ activePanel, onSelect }: {
  activePanel: WorkspacePanelId;
  onSelect: (panel: WorkspacePanelId) => void;
}) {
  const { t } = useTranslation();
  return (
    <nav className="workspace-panel-rail" aria-label={t("workspace.panelRail")}>
      {WORKSPACE_APPS.map(({ id, Icon, labelKey, shortLabelKey }) => {
        const isActive = activePanel === id;
        const label = t(labelKey);
        return (
          <Button variant="ghost"
            key={id}
            type="button"
            className={isActive ? "workspace-panel-tab is-active" : "workspace-panel-tab"}
            onClick={() => onSelect(id)}
            data-tooltip={label}
            aria-label={label}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon aria-hidden="true" size={19} />
            <span>{t(shortLabelKey)}</span>
          </Button>
        );
      })}
    </nav>
  );
}
