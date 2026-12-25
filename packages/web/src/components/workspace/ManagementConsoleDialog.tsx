/**
 * [INPUT]: 控制台类型、标题和会话地址。
 * [OUTPUT]: Docker 与虚拟机共享的交互式终端。
 * [POS]: 管理 WebSocket、主题、尺寸同步和断开清理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogHeader } from "@cyberos/ui";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { applyTerminalOptions, terminalOptions } from "../../lib/terminal-theme.js";
import { ModalPortal } from "../common/ModalPortal.js";
import "@xterm/xterm/css/xterm.css";

export function ManagementConsoleDialog({ kind, title, websocketUrl, onClose }: {
  kind: "docker" | "vm";
  title: string;
  websocketUrl: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const terminalRef = useRef<HTMLDivElement | null>(null);
  const consoleMessages = () => kind === "vm" ? {
    connecting: t("workspace.management.virtualMachines.consoleConnecting"),
    ready: t("workspace.management.virtualMachines.consoleReady"),
    closed: t("workspace.management.virtualMachines.consoleClosed"),
    disconnected: t("workspace.management.virtualMachines.consoleDisconnected")
  } : {
    connecting: t("workspace.management.docker.consoleConnecting"),
    ready: t("workspace.management.docker.consoleReady"),
    closed: t("workspace.management.docker.consoleClosed"),
    disconnected: t("workspace.management.docker.consoleDisconnected")
  };
  const messagesRef = useRef({
    ...consoleMessages()
  });

  useEffect(() => {
    messagesRef.current = consoleMessages();
  }, [kind, t]);

  useEffect(() => {
    if (!terminalRef.current) {
      return;
    }
    let disposed = false;
    let terminal: Terminal | null = null;
    let socket: WebSocket | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let appearanceObserver: MutationObserver | null = null;
    let disposable: { dispose(): void } | null = null;
    const openTimer = window.setTimeout(() => {
      if (disposed || !terminalRef.current) {
        return;
      }
      terminal = new Terminal({
        cursorBlink: true,
        convertEol: true,
        ...terminalOptions(terminalRef.current)
      });
      const fitAddon = new FitAddon();
      terminal.loadAddon(fitAddon);
      terminal.open(terminalRef.current);
      const syncAppearance = () => {
        if (terminal && terminalRef.current) {
          applyTerminalOptions(terminal, terminalRef.current);
        }
      };
      const appShell = terminalRef.current.closest(".app-shell");
      appearanceObserver = new MutationObserver(syncAppearance);
      if (appShell) {
        appearanceObserver.observe(appShell, {
          attributes: true,
          attributeFilter: ["style"]
        });
      }
      fitAddon.fit();

      socket = new WebSocket(consoleWebSocketUrl(websocketUrl));
      const writeLine = (value: string) => {
        if (!disposed) {
          terminal?.writeln(value);
        }
      };
      const sendResize = () => {
        if (socket?.readyState === WebSocket.OPEN && terminal) {
          socket.send(JSON.stringify({ type: "resize", cols: terminal.cols, rows: terminal.rows }));
        }
      };
      resizeObserver = new ResizeObserver(() => {
        fitAddon.fit();
        sendResize();
      });
      resizeObserver.observe(terminalRef.current);
      disposable = terminal.onData((data) => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: "input", data }));
        }
      });
      socket.addEventListener("open", () => {
        writeLine(messagesRef.current.connecting);
        sendResize();
      });
      socket.addEventListener("message", (event) => {
        if (disposed) {
          return;
        }
        const message = parseConsoleMessage(event.data);
        if (message?.type === "output") {
          terminal?.write(message.data);
        }
        if (message?.type === "ready") {
          writeLine(messagesRef.current.ready);
        }
        if (message?.type === "error") {
          writeLine(`\r\n${message.error}`);
        }
        if (message?.type === "exit") {
          writeLine(`\r\n${messagesRef.current.closed}`);
        }
      });
      socket.addEventListener("close", () => {
        writeLine(`\r\n${messagesRef.current.disconnected}`);
      });
    }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(openTimer);
      resizeObserver?.disconnect();
      appearanceObserver?.disconnect();
      disposable?.dispose();
      socket?.close();
      terminal?.dispose();
    };
  }, [websocketUrl]);

  return (
    <ModalPortal className="management-modal-backdrop" role="presentation" onRequestClose={onClose}>
      <section className="management-modal management-console-modal" role="dialog" aria-modal="true" aria-labelledby="management-console-title">
        <DialogHeader title={title} eyebrow={<>{t("workspace.management.actions.console")}</>} headingId="management-console-title" actions={<><UiButton variant="ghost" iconOnly type="button" className="management-icon-action" onClick={onClose} aria-label={t("common.actions.dismissNotification")} data-tooltip={t("common.actions.dismissNotification")}>
            <X aria-hidden="true" size={14} />
          </UiButton></>} />
        <div ref={terminalRef} className="management-terminal" />
      </section>
    </ModalPortal>
  );
}

function consoleWebSocketUrl(pathname: string): string {
  const url = new URL(pathname, window.location.origin);
  url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

function parseConsoleMessage(raw: unknown):
  | { type: "ready" }
  | { type: "output"; data: string }
  | { type: "error"; error: string }
  | { type: "exit" }
  | null {
  try {
    const parsed = JSON.parse(String(raw)) as { type?: unknown; data?: unknown; error?: unknown };
    if (parsed.type === "ready" || parsed.type === "exit") {
      return { type: parsed.type };
    }
    if (parsed.type === "output" && typeof parsed.data === "string") {
      return { type: "output", data: parsed.data };
    }
    if (parsed.type === "error" && typeof parsed.error === "string") {
      return { type: "error", error: parsed.error };
    }
  } catch {
    return null;
  }
  return null;
}
