/**
 * [INPUT]: 终端面板可见性、标签生命周期与工作台控制器。
 * [OUTPUT]: 终端标题栏、会话画布、状态和对话框。
 * [POS]: 只组合已访问会话，切换标签保留各自连接。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader, Field, Input } from "@cyberos/ui";
import { ModalPortal } from "../common/ModalPortal.js";
import { useTranslation } from "react-i18next";
import { LoaderCircle, Pencil, Plus, RefreshCw, TerminalSquare, X } from "lucide-react";
import { terminalTabLabel } from "../../lib/terminal-tabs.js";
import { TerminalTabBar } from "./terminal/TerminalTabBar.js";
import { useTerminalTabs } from "./terminal/useTerminalTabs.js";
export { TerminalTabBar } from "./terminal/TerminalTabBar.js";
import { TerminalSessionView } from "./terminal/TerminalSessionView.js";
import { TerminalToolbar, TerminalSearchBar, TerminalStatusBar } from "./terminal/TerminalControls.js";
import { TerminalClipboardDialog } from "./terminal/TerminalClipboardDialog.js";
import { useTerminalWorkbench } from "./terminal/useTerminalWorkbench.js";
export { terminalReconnectDelay } from "../../lib/terminal-workbench.js";
import { TerminalContentSkeleton, TerminalTabsSkeleton } from "./PanelLoadingSkeletons.js";
import { PanelHeader, PanelHeaderAction, PanelHeaderActions } from "./PanelHeader.js";

export function LocalTerminalPanel({
  active
}: {
  active: boolean;
}) {
  const { t } = useTranslation();
  const {
    tabState, initialLoading, loading, currentLoadError, tabs, activeTab, activeViewState,
    atLocalLimit, visibleTabs, pendingAction, actionError, setActionError, connectionVersions,
    renameCandidate, setRenameCandidate, renameValue, setRenameValue, closeCandidate, setCloseCandidate,
    selectTab, refreshTabs, updateViewState, openRenameDialog, submitRename, closeTab, reconnect, createTab, restartTab
  } = useTerminalTabs(active);
  const controlsDisabled = initialLoading || !activeTab || Boolean(pendingAction);
  const workbench = useTerminalWorkbench({ active, tabId: activeTab?.id ?? null, busy: Boolean(pendingAction), viewState: activeViewState });

  return (
    <section
      ref={workbench.panelRef}
      className="workspace-terminal-panel"
      hidden={!active}
      aria-hidden={!active}
      aria-label={t("workspace.terminal.title")}
      aria-busy={initialLoading || loading || undefined}
    >
      <PanelHeader
        className="workspace-terminal-overview"
        icon={<TerminalSquare aria-hidden="true" size={20} />}
        title={t("workspace.terminal.title")}
        subtitle={t("workspace.terminal.description")}
        actions={<PanelHeaderActions label={t("workspace.terminal.actionsLabel")} className="workspace-terminal-actions">
          <PanelHeaderAction
            label={t("workspace.terminal.rename")}
            type="button"
            onClick={() => activeTab && openRenameDialog(activeTab)}
            disabled={controlsDisabled}
          >
            <Pencil aria-hidden="true" size={16} />
          </PanelHeaderAction>
          <PanelHeaderAction
            label={t("workspace.terminal.restart")}
            type="button"
            onClick={() => activeTab && void restartTab(activeTab.id)}
            disabled={controlsDisabled}
          >
            <RefreshCw aria-hidden="true" size={16} />
          </PanelHeaderAction>
          <PanelHeaderAction
            label={t("workspace.terminal.close")}
            type="button"
            className="is-danger"
            onClick={() => {
              setActionError(null);
              if (activeTab) setCloseCandidate(activeTab);
            }}
            disabled={controlsDisabled}
          >
            <X aria-hidden="true" size={17} />
          </PanelHeaderAction>
        </PanelHeaderActions>}
      />

      <div className={`workspace-terminal-frame${workbench.searchOpen ? " has-search" : ""}`}>
        <div className="workspace-terminal-header">
          {initialLoading ? (
            <TerminalTabsSkeleton />
          ) : tabState ? (
            <TerminalTabBar
              tabs={tabs}
              activeTabId={tabState.activeTabId}
              maxSessions={tabState.maxSessions}
              createDisabled={Boolean(pendingAction) || atLocalLimit}
              onSelect={(tabId) => void selectTab(tabId)}
              onCreate={() => void createTab()}
              onRename={openRenameDialog}
            />
          ) : (
            <div className="workspace-terminal-tabs-placeholder" aria-hidden="true" />
          )}
          <TerminalToolbar
            disabled={controlsDisabled}
            connected={activeViewState?.status === "connected"}
            hasSelection={Boolean(activeViewState?.hasSelection)}
            searchOpen={workbench.searchOpen}
            fullscreen={workbench.fullscreen}
            fullscreenSupported={workbench.fullscreenSupported}
            onSearch={workbench.searchOpen ? workbench.closeSearch : workbench.openSearch}
            onCopy={() => void workbench.copy()}
            onPaste={() => void workbench.pasteFromClipboard()}
            onFullscreen={() => void workbench.toggleFullscreen()}
          />
        </div>
        {workbench.searchOpen ? <TerminalSearchBar query={workbench.query} found={workbench.found} onSearch={workbench.search} onClose={workbench.closeSearch} /> : null}

        <div className="workspace-terminal-stage">
          {initialLoading ? <span className="visually-hidden" role="status">{t("common.states.loading")}</span> : null}
          {initialLoading ? (
            <TerminalContentSkeleton />
          ) : currentLoadError && !tabState ? (
            <TerminalEmptyState
              title={t("workspace.terminal.loadFailed")}
              detail={currentLoadError}
              actionLabel={t("workspace.terminal.retry")}
              onAction={() => void refreshTabs(true)}
            />
          ) : tabState && tabs.length === 0 ? (
            <TerminalEmptyState
              title={t("workspace.terminal.emptyTitle")}
              detail={t("workspace.terminal.emptyBody")}
              actionLabel={t("workspace.terminal.newTab")}
              onAction={() => void createTab()}
              disabled={Boolean(pendingAction)}
            />
          ) : null}

          {visibleTabs.map((tab) => (
            <TerminalSessionView
              key={tab.id}
              tabId={tab.id}
              inputEnabled={!pendingAction}
              label={terminalTabLabel(tab, t)}
              active={active && tab.id === tabState?.activeTabId}
              connectionVersion={connectionVersions[tab.id] ?? 0}
              connectionError={String(t("workspace.terminal.connectionError"))}
              disconnectedError={String(t("workspace.terminal.disconnectedError"))}
              onStateChange={updateViewState}
              onController={workbench.onController}
              onPaste={workbench.onPaste}
              onShortcut={workbench.onShortcut}
              onInputError={workbench.onInputError}
            />
          ))}

          {activeTab && activeViewState?.status === "takenOver" ? (
            <div className="workspace-terminal-notice" role="status">
              <strong>{t("workspace.terminal.takenOverTitle")}</strong>
              <span>{t("workspace.terminal.takenOverBody")}</span>
              <UiButton variant="secondary" type="button" className="secondary-button" onClick={() => reconnect(activeTab.id)}>
                <RefreshCw aria-hidden="true" size={14} />
                <span>{t("workspace.terminal.takeOver")}</span>
              </UiButton>
            </div>
          ) : activeTab && activeViewState?.status === "exited" ? (
            <div className="workspace-terminal-notice" role="status">
              <strong>{t("workspace.terminal.exitedTitle")}</strong>
              <span>{t("workspace.terminal.exitedBody")}</span>
              <UiButton variant="secondary" type="button" className="secondary-button" onClick={() => void restartTab(activeTab.id)} disabled={Boolean(pendingAction)}>
                <RefreshCw aria-hidden="true" size={14} />
                <span>{t("workspace.terminal.restart")}</span>
              </UiButton>
            </div>
          ) : null}

          {actionError ? (
            <div className="workspace-terminal-error" role="alert">
              <span>{actionError}</span>
              <UiButton iconOnly variant="ghost" type="button" onClick={() => setActionError(null)} aria-label={t("common.actions.close")} data-tooltip={t("common.actions.close")}>
                <X aria-hidden="true" size={14} />
              </UiButton>
            </div>
          ) : null}
        </div>
        <TerminalStatusBar state={activeViewState} feedback={workbench.feedback} />
      </div>
      {workbench.clipboard ? <TerminalClipboardDialog key={workbench.clipboard.kind} state={workbench.clipboard} onClose={workbench.closeClipboard} onSubmit={workbench.submitClipboard} /> : null}

      {renameCandidate ? (
        <ModalPortal className="file-action-backdrop" role="presentation" onRequestClose={() => setRenameCandidate(null)} closeDisabled={Boolean(pendingAction)} onMouseDown={(event) => event.currentTarget === event.target && setRenameCandidate(null)}>
          <form className="file-action-dialog" role="dialog" aria-modal="true" aria-labelledby="terminal-rename-title" onSubmit={(event) => void submitRename(event)}>
            <DialogHeader title={terminalTabLabel(renameCandidate, t)} eyebrow={<>{t("workspace.terminal.rename")}</>} headingId="terminal-rename-title" />
            <Field className="file-action-field" label={t("workspace.terminal.tabName")}>

              <Input
                autoFocus
                value={renameValue}
                maxLength={64}
                onChange={(event) => setRenameValue(event.target.value)}
                aria-describedby="terminal-rename-hint"
              />
            </Field>
            <p id="terminal-rename-hint" className="file-action-hint">{t("workspace.terminal.renameHint")}</p>
            {actionError ? <p className="file-action-error" role="alert">{actionError}</p> : null}
            <DialogActions>
              <UiButton variant="secondary" type="button" className="secondary-button" onClick={() => setRenameCandidate(null)} disabled={Boolean(pendingAction)}>{t("common.actions.cancel")}</UiButton>
              <UiButton variant="primary" type="submit" className="primary-button" disabled={Boolean(pendingAction)} aria-busy={pendingAction === "rename" || undefined}>
                {pendingAction === "rename" ? t("common.actions.saving") : t("workspace.terminal.saveName")}
              </UiButton>
            </DialogActions>
          </form>
        </ModalPortal>
      ) : null}

      {closeCandidate ? (
        <ModalPortal className="file-action-backdrop" role="presentation" onRequestClose={() => setCloseCandidate(null)} closeDisabled={Boolean(pendingAction)}>
          <section className="file-action-dialog" role="dialog" aria-modal="true" aria-labelledby="terminal-close-title">
            <DialogHeader title={terminalTabLabel(closeCandidate, t)} eyebrow={<>{t("workspace.terminal.close")}</>} headingId="terminal-close-title" />
            <p className="file-action-copy">{t("workspace.terminal.closeConfirm")}</p>
            {actionError ? <p className="file-action-error" role="alert">{actionError}</p> : null}
            <DialogActions>
              <UiButton variant="secondary" type="button" className="secondary-button" onClick={() => setCloseCandidate(null)} disabled={Boolean(pendingAction)}>{t("common.actions.cancel")}</UiButton>
              <UiButton variant="danger" type="button" className="danger-button" onClick={() => void closeTab()} disabled={Boolean(pendingAction)} aria-busy={pendingAction === "close" || undefined}>
                {pendingAction === "close" ? t("workspace.terminal.closing") : t("workspace.terminal.closeAndStop")}
              </UiButton>
            </DialogActions>
          </section>
        </ModalPortal>
      ) : null}
    </section>
  );
}

export function terminalInitialLoadPending(terminalScope: string | undefined, settledScope: string | null): boolean {
  return Boolean(terminalScope && terminalScope !== settledScope);
}

function TerminalEmptyState({
  title,
  detail,
  actionLabel,
  onAction,
  disabled = false
}: {
  title: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="workspace-terminal-empty">
      <TerminalSquare aria-hidden="true" size={24} />
      <strong>{title}</strong>
      {detail ? <span>{detail}</span> : null}
      {actionLabel && onAction ? (
        <UiButton variant="secondary" type="button" className="secondary-button" onClick={onAction} disabled={disabled} aria-busy={disabled || undefined}>
          {disabled ? <LoaderCircle className="is-spinning" aria-hidden="true" size={14} /> : <Plus aria-hidden="true" size={14} />}
          <span>{actionLabel}</span>
        </UiButton>
      ) : null}
    </div>
  );
}
