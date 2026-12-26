/**
 * [INPUT]: 接口清单和语言环境。
 * [OUTPUT]: 接口流量曲线与采样状态。
 * [POS]: 负责网络流量定时采样和接口切换清理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Field, SectionHeader } from "@cyberos/ui";
import { Activity, CircleAlert, Download, Upload } from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getSystemNetworkTraffic, type NetworkTrafficSummary } from "../../api.js";
import { formatBytes } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { calculateNetworkTrafficRate } from "../../lib/network-traffic.js";
import { CustomSelect } from "../common/CustomSelect.js";
import type { Translate } from "./ManagementWidgets.js";
import type { NetworkInterface } from "./NetworkInterfaceDetails.js";

interface NetworkTrafficPoint {
  timestamp: number;
  rxBytesPerSecond: number;
  txBytesPerSecond: number;
}

const NETWORK_TRAFFIC_INTERVAL_MS = 2_000;
const NETWORK_TRAFFIC_HISTORY_LIMIT = 31;

export function NetworkTrafficMonitor({
  interfaces,
  locale,
  t
}: {
  interfaces: NetworkInterface[];
  locale: SupportedLocale;
  t: Translate;
}) {
  const [selectedInterfaceId, setSelectedInterfaceId] = useState("all");
  const [history, setHistory] = useState<NetworkTrafficPoint[]>([]);
  const [trafficState, setTrafficState] = useState<"sampling" | "ready" | "error">("sampling");
  const selectableInterfaces = useMemo(
    () => interfaces.filter((networkInterface) => networkInterface.kind !== "loopback"),
    [interfaces]
  );
  const interfaceKey = selectableInterfaces.map((networkInterface) => networkInterface.id).join("\u0000");
  const timeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { minute: "2-digit", second: "2-digit" }),
    [locale]
  );

  useEffect(() => {
    if (selectedInterfaceId !== "all" && !selectableInterfaces.some((networkInterface) => networkInterface.id === selectedInterfaceId)) {
      setSelectedInterfaceId("all");
    }
  }, [interfaceKey, selectableInterfaces, selectedInterfaceId]);

  useEffect(() => {
    let active = true;
    let requestActive = false;
    let previous: NetworkTrafficSummary | null = null;
    const monitoredIds = new Set(
      selectedInterfaceId === "all"
        ? selectableInterfaces.map((networkInterface) => networkInterface.id)
        : [selectedInterfaceId]
    );

    setHistory([]);
    setTrafficState("sampling");

    async function sample() {
      if (requestActive) {
        return;
      }
      requestActive = true;
      try {
        const current = await getSystemNetworkTraffic();
        if (!active) {
          return;
        }
        if (previous) {
          const rate = calculateNetworkTrafficRate(previous, current, monitoredIds);
          if (rate) {
            setHistory((points) => [
              ...points,
              { timestamp: Date.parse(current.collectedAt), ...rate }
            ].slice(-NETWORK_TRAFFIC_HISTORY_LIMIT));
            setTrafficState("ready");
          }
        }
        previous = current;
      } catch {
        if (active) {
          setTrafficState("error");
        }
      } finally {
        requestActive = false;
      }
    }

    void sample();
    const interval = window.setInterval(() => void sample(), NETWORK_TRAFFIC_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [interfaceKey, selectableInterfaces, selectedInterfaceId]);

  const current = history.at(-1) ?? null;
  const chartData = history.map((point) => ({
    ...point,
    label: timeFormatter.format(point.timestamp)
  }));

  return (
    <section className="management-section network-traffic-section">
      <SectionHeader className="management-section-header network-traffic-header" title={t("workspace.management.network.traffic.title")} description={t("workspace.management.network.traffic.description")} actions={<><Field className="network-traffic-interface-select" label={t("workspace.management.network.traffic.interface")}>

          <CustomSelect
            value={selectedInterfaceId}
            onChange={(selectedValue) => setSelectedInterfaceId(selectedValue)}
            ariaLabel={t("workspace.management.network.traffic.interface")}
            options={[{ value: "all", label: t("workspace.management.network.traffic.allInterfaces") }, ...(selectableInterfaces.map((networkInterface) => ({ value: networkInterface.id, label: networkInterface.name })))]}
          />
        </Field></>} />

      <div className="network-traffic-body">
        <div className="network-traffic-stats">
          <div data-tone="rx">
            <Download aria-hidden="true" size={16} />
            <span>{t("workspace.management.network.traffic.received")}</span>
            <strong>{formatNetworkTrafficRate(current?.rxBytesPerSecond ?? null, locale, t)}</strong>
          </div>
          <div data-tone="tx">
            <Upload aria-hidden="true" size={16} />
            <span>{t("workspace.management.network.traffic.transmitted")}</span>
            <strong>{formatNetworkTrafficRate(current?.txBytesPerSecond ?? null, locale, t)}</strong>
          </div>
        </div>

        <div className="network-traffic-chart" aria-label={t("workspace.management.network.traffic.chartLabel")}>
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 2, bottom: 0 }}>
                <defs>
                  <linearGradient id="networkTrafficRx" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-soft-text)" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="var(--accent-soft-text)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="networkTrafficTx" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--success-text)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--success-text)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line-soft)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--muted-2)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={28} />
                <YAxis tickFormatter={(value) => formatNetworkTrafficRate(Number(value), locale, t)} tick={{ fill: "var(--muted-2)", fontSize: 10 }} tickLine={false} axisLine={false} width={72} />
                <Tooltip
                  contentStyle={{ background: "var(--modal-bg)", border: "1px solid var(--line)", borderRadius: 5, color: "var(--text)", fontSize: 11 }}
                  labelStyle={{ color: "var(--muted)", marginBottom: 4 }}
                  formatter={(value, name) => [
                    formatNetworkTrafficRate(Number(value), locale, t),
                    name === "rxBytesPerSecond"
                      ? t("workspace.management.network.traffic.received")
                      : t("workspace.management.network.traffic.transmitted")
                  ]}
                />
                <Area type="monotone" dataKey="rxBytesPerSecond" stroke="var(--accent-soft-text)" strokeWidth={2} fill="url(#networkTrafficRx)" isAnimationActive={false} />
                <Area type="monotone" dataKey="txBytesPerSecond" stroke="var(--success-text)" strokeWidth={2} fill="url(#networkTrafficTx)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="network-traffic-empty" data-state={trafficState}>
              {trafficState === "error" ? <CircleAlert aria-hidden="true" size={18} /> : <Activity aria-hidden="true" size={18} />}
              <span>{t(`workspace.management.network.traffic.${trafficState}`)}</span>
            </div>
          )}
        </div>

        <div className="network-traffic-legend" aria-live="polite">
          <span><i data-tone="rx" />{t("workspace.management.network.traffic.received")}</span>
          <span><i data-tone="tx" />{t("workspace.management.network.traffic.transmitted")}</span>
          <small>{t("workspace.management.network.traffic.window", { count: history.length })}</small>
        </div>
      </div>
    </section>
  );
}

function formatNetworkTrafficRate(value: number | null, locale: SupportedLocale, t: Translate): string {
  return value === null ? t("common.dash") : `${formatBytes(Math.max(0, value), locale)}/s`;
}
