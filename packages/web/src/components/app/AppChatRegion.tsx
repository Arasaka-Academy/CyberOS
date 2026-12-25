/**
 * [INPUT]: 会话、审批、设置加载状态与跨区域动作。
 * [OUTPUT]: Agent 路由内的懒加载聊天面板、骨架和桌面播放入口。
 * [POS]: 应用视图组合层，连接和会话状态由 App 保持。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { lazy, Suspense, type ComponentProps } from "react";
import type { AgentSessionRuntimeState } from "../../lib/use-agent-session-runtime.js";
import type { useWorkspaceActions } from "../../lib/use-workspace-actions.js";
import { MobileAppScope } from "../../mobile/MobileNavigation.js";
import { ChatPaneSkeleton } from "../chat/ChatPaneSkeleton.js";
import { PlaybackMenu } from "../playback/PlaybackMenu.js";

const ChatPane = lazy(() => import("../chat/ChatPane.js").then((module) => ({ default: module.ChatPane })));

type AppChatRegionProps = Pick<ComponentProps<typeof ChatPane>,
  "active" | "selectedRoot" | "activeCapabilityApprovals" | "status" | "locale" | "modelSettings" |
  "voiceEntry" | "notificationUnreadCount" | "onOpenSettings" | "onOpenNotifications" |
  "onRequestSystemPower" | "onOpenWorkspacePath"
> & {
  compact: boolean;
  agent: AgentSessionRuntimeState;
  initialModelSettingsLoading: boolean;
  onOpenBluetoothSettings: () => void;
  onCapabilityDecision: ReturnType<typeof useWorkspaceActions>["handleCapabilityDecision"];
};

export function AppChatRegion({
  compact, agent, initialModelSettingsLoading, onOpenBluetoothSettings, onCapabilityDecision, ...pane
}: AppChatRegionProps) {
  if (!pane.active) return null;
  return (
    <MobileAppScope.Provider value="agent">
      <Suspense fallback={<ChatPaneSkeleton active />}>
        <ChatPane
          {...pane}
          playbackEntry={compact ? null : <PlaybackMenu onOpenBluetoothSettings={onOpenBluetoothSettings} />}
          activeSessionSummary={agent.sessions.find((item) => item.id === agent.activeSessionId)}
          sessions={agent.sessions}
          activeSessionId={agent.activeSessionId}
          transcript={agent.transcript}
          transcriptPhase={agent.transcriptPhase}
          initialDataLoading={agent.initialSessionLoading || initialModelSettingsLoading}
          agentToolActivities={agent.agentToolActivities}
          message={agent.message}
          composerPath={agent.composerPath}
          activeJobId={agent.activeJobId}
          activeJobStatus={agent.activeJobStatus}
          retryJobId={agent.retryJobId}
          hasSession={Boolean(agent.session)}
          messageSubmitting={agent.messageSubmitting}
          transcriptRef={agent.transcriptRef}
          onCreateAgent={() => void agent.createAgent()}
          onDeleteSession={() => void agent.deleteActiveSession()}
          onSelectSession={(session) => void agent.selectSession(session)}
          onApproveCapability={(approval, options) => void onCapabilityDecision(approval, "approved", options)}
          onRejectCapability={(approval) => void onCapabilityDecision(approval, "rejected")}
          onSubmitMessage={(event, mode) => void agent.submitMessage(event, mode)}
          onMessageChange={agent.setMessage}
          onClearComposerPath={() => agent.setComposerPath(null)}
          onCancelActiveJob={() => void agent.cancelActiveJob()}
          onRetryInterruptedJob={() => void agent.retryInterruptedJob()}
        />
      </Suspense>
    </MobileAppScope.Provider>
  );
}
