/**
 * [INPUT]: 移动端导航上下文、工作区面板持久化和分栏布局参数。
 * [OUTPUT]: 应用壳层的工作区导航、移动视图切换和分栏交互状态。
 * [POS]: App 组合层的壳层运行时，隔离导航与布局副作用，不承载业务领域数据。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent
} from "react";
import { useMobileConnection } from "../mobile/MobileHome.js";
import { useMobileNavigation } from "../mobile/MobileNavigation.js";
import { isWorkspacePanelId } from "../config/workspace-panels.js";
import {
  readStoredWorkspacePanel,
  writeStoredWorkspacePanel,
  type WorkspacePanelId
} from "./workspace-panel-settings.js";
import {
  clampSplitWidth,
  readStoredSplitWidth,
  writeStoredSplitWidth
} from "./layout.js";

type MobileView = "chat" | "workspace";

export function useAppShellRuntime() {
  const navigation = useMobileNavigation()!;
  const connection = useMobileConnection(navigation.compact);
  const [workspacePanel, setWorkspacePanel] = useState<WorkspacePanelId>(readStoredWorkspacePanel);
  const activePanel = isWorkspacePanelId(navigation.route) ? navigation.route : workspacePanel;
  const workspaceActive = !navigation.compact || isWorkspacePanelId(navigation.route);

  useEffect(() => {
    setWorkspacePanel(activePanel);
    writeStoredWorkspacePanel(activePanel);
  }, [activePanel]);

  const changePanel = useCallback((panel: WorkspacePanelId) => {
    setWorkspacePanel(panel);
    navigation.openApp(panel);
  }, [navigation]);

  const setMobileView = useCallback((view: MobileView) => {
    if (view === "workspace") changePanel("files");
    else navigation.openApp("agent");
  }, [changePanel, navigation]);

  const [filesPanelActivationId, setFilesPanelActivationId] = useState(0);
  const activateFilesPanel = useCallback(() => {
    setFilesPanelActivationId((current) => current + 1);
  }, []);

  const [splitWidth, setSplitWidth] = useState(() => readStoredSplitWidth());
  const [resizing, setResizing] = useState(false);

  useEffect(() => {
    if (!resizing) return;

    function handlePointerMove(event: globalThis.PointerEvent) {
      setSplitWidth(clampSplitWidth(event.clientX));
    }

    function handlePointerUp() {
      setResizing(false);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [resizing]);

  useEffect(() => {
    writeStoredSplitWidth(splitWidth);
  }, [splitWidth]);

  const appStyle = useMemo(
    () => ({ "--chat-pane-width": `${splitWidth}px` }) as CSSProperties,
    [splitWidth]
  );

  const startResize = useCallback((event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setResizing(true);
  }, []);

  const resizeWithKeyboard = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplitWidth((current) => clampSplitWidth(current - 24));
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplitWidth((current) => clampSplitWidth(current + 24));
    }
  }, []);

  return {
    navigation,
    connection,
    activePanel,
    workspaceActive,
    changePanel,
    setMobileView,
    filesPanelActivationId,
    activateFilesPanel,
    splitWidth,
    resizing,
    appStyle,
    startResize,
    resizeWithKeyboard
  };
}
