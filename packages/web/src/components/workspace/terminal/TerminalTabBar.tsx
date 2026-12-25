/**
 * [INPUT]: 终端标签、选中状态和操作回调。
 * [OUTPUT]: 可滚动标签、键盘导航与新建入口。
 * [POS]: 终端标签展示层。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton } from "@cyberos/ui";
import { Plus, TerminalSquare } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { TerminalTab } from "../../../api.js";
import { terminalTabLabel, terminalTabNavigationTarget, type TerminalTabNavigationKey } from "../../../lib/terminal-tabs.js";

export function TerminalTabBar({
  tabs,
  activeTabId,
  maxSessions,
  createDisabled,
  onSelect,
  onCreate,
  onRename
}: {
  tabs: TerminalTab[];
  activeTabId: string | null;
  maxSessions: number;
  createDisabled: boolean;
  onSelect: (tabId: string) => void;
  onCreate: () => void;
  onRename?: (tab: TerminalTab) => void;
}) {
  const { t } = useTranslation();
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (activeTabId) {
      tabRefs.current.get(activeTabId)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [activeTabId, tabs]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, tabId: string) {
    if (!isTerminalNavigationKey(event.key)) {
      return;
    }
    event.preventDefault();
    const targetId = terminalTabNavigationTarget(tabs, tabId, event.key);
    if (!targetId) {
      return;
    }
    onSelect(targetId);
    window.setTimeout(() => tabRefs.current.get(targetId)?.focus(), 0);
  }

  return (
    <div className="workspace-terminal-tabbar">
      <div className="workspace-terminal-tabs" role="tablist" aria-label={t("workspace.terminal.tabsLabel")}>
        {tabs.map((tab) => {
          const selected = tab.id === activeTabId;
          return (
            <UiButton variant="ghost"
              key={tab.id}
              ref={(element) => {
                if (element) tabRefs.current.set(tab.id, element);
                else tabRefs.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              className={`workspace-terminal-tab${selected ? " is-active" : ""}`}
              aria-selected={selected}
              aria-controls={`terminal-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              data-tooltip={terminalTabLabel(tab, t)}
              onClick={() => onSelect(tab.id)}
              onDoubleClick={() => onRename?.(tab)}
              onKeyDown={(event) => handleKeyDown(event, tab.id)}
            >
              <TerminalSquare aria-hidden="true" size={14} />
              <span>{terminalTabLabel(tab, t)}</span>
            </UiButton>
          );
        })}
      </div>
      <UiButton iconOnly variant="ghost"
        type="button"
        className="workspace-terminal-new-tab"
        onClick={onCreate}
        disabled={createDisabled}
        data-tooltip={createDisabled && tabs.length >= maxSessions ? t("workspace.terminal.limitReached", { count: maxSessions }) : t("workspace.terminal.newTab")}
        aria-label={t("workspace.terminal.newTab")}
      >
        <Plus aria-hidden="true" size={15} />
      </UiButton>
    </div>
  );
}

function isTerminalNavigationKey(key: string): key is TerminalTabNavigationKey {
  return key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End";
}
