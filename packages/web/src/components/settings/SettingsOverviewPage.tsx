/**
 * [INPUT]: 系统信息、语言、加载状态和重试操作。
 * [OUTPUT]: 身份、硬件、服务、进程与路径概览。
 * [POS]: 设置概览页，存储卷读取故障单独展示。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DescriptionList, Notice, Section } from "@cyberos/ui";
import { Cpu, HardDrive, MemoryStick, MonitorCog, Server } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { SystemInfo } from "../../api.js";
import { formatBytes, formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";

type Translate = (key: string, options?: Record<string, unknown>) => unknown;

export function SettingsOverviewPage({
  systemInfo,
  loading,
  locale,
  onRetry
}: {
  systemInfo: SystemInfo | null;
  loading: boolean;
  locale: SupportedLocale;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const unavailable = String(t("common.dash"));
  const volumeErrors = systemInfo?.storage.volumes.filter(volume => volume.status === "error" && volume.error) ?? [];
  const metricItems = [
    {
      value: systemInfo?.identity.hostname ?? String(t("common.dash")),
      label: t("settings.system.labels.hostname")
    },
    {
      value: systemInfo
        ? `${systemInfo.operatingSystem.type} ${systemInfo.operatingSystem.release}`
        : String(t("common.dash")),
      label: t("settings.system.labels.os")
    },
    {
      value: systemInfo
        ? formatDuration(systemInfo.operatingSystem.uptimeSeconds, locale, t)
        : String(t("common.dash")),
      label: t("settings.system.metrics.uptime")
    }
  ];
  const hardwareRows: SettingsInfoRow[] = [
    {
      label: t("settings.system.labels.cpuModel"),
      value: systemInfo?.hardware.cpuModel ?? unavailable
    },
    {
      label: t("settings.system.labels.architecture"),
      value: systemInfo
        ? `${systemInfo.operatingSystem.arch} / ${systemInfo.operatingSystem.machine}`
        : unavailable
    },
    {
      label: t("settings.system.labels.cpuThreads"),
      value: systemInfo ? formatLocaleNumber(systemInfo.hardware.cpuThreads, locale) : unavailable
    },
    {
      label: t("settings.system.labels.cpuSpeed"),
      value: systemInfo?.hardware.cpuSpeedMHz === null || systemInfo?.hardware.cpuSpeedMHz === undefined
        ? unavailable
        : t("settings.system.values.megahertz", {
            value: formatLocaleNumber(systemInfo.hardware.cpuSpeedMHz, locale)
          })
    },
    {
      label: t("settings.system.labels.physicalMemory"),
      value: systemInfo ? formatBytes(systemInfo.hardware.memory.totalBytes, locale) : unavailable
    }
  ];
  const runtimeMemory = systemInfo?.runtime.memory;
  const serviceRows: SettingsInfoRow[] = [
    {
      label: t("settings.system.labels.apiBind"),
      value: systemInfo ? `${systemInfo.cyberos.apiHost}:${systemInfo.cyberos.apiPort}` : unavailable
    },
    {
      label: t("settings.system.labels.allowedOrigins"),
      value: systemInfo ? formatLocaleNumber(systemInfo.cyberos.allowedOriginCount, locale) : unavailable
    },
    {
      label: t("settings.system.labels.workerPoll"),
      value: systemInfo
        ? t("settings.system.values.milliseconds", {
            value: formatLocaleNumber(systemInfo.cyberos.workerPollMs, locale)
          })
        : unavailable
    },
    {
      label: t("settings.system.labels.authMode"),
      value: systemInfo?.identity.authMode ?? unavailable
    }
  ];
  const processRows: SettingsInfoRow[] = [
    {
      label: t("settings.system.labels.nodeVersion"),
      value: systemInfo?.runtime.nodeVersion ?? unavailable
    },
    {
      label: t("settings.system.labels.pid"),
      value: systemInfo ? formatLocaleNumber(systemInfo.runtime.pid, locale) : unavailable
    },
    {
      label: t("settings.system.labels.processUptime"),
      value: systemInfo ? formatDuration(systemInfo.runtime.uptimeSeconds, locale, t) : unavailable
    },
    {
      label: t("settings.system.labels.rss"),
      value: runtimeMemory ? formatBytes(runtimeMemory.rssBytes, locale) : unavailable
    },
    {
      label: t("settings.system.labels.heapUsed"),
      value: runtimeMemory
        ? `${formatBytes(runtimeMemory.heapUsedBytes, locale)} / ${formatBytes(runtimeMemory.heapTotalBytes, locale)}`
        : unavailable
    },
    {
      label: t("settings.system.labels.cwd"),
      value: systemInfo?.runtime.cwd ?? unavailable,
      mono: true
    },
    {
      label: t("settings.system.labels.execPath"),
      value: systemInfo?.runtime.execPath ?? unavailable,
      mono: true
    }
  ];
  const pathRows: SettingsInfoRow[] = [
    {
      label: t("settings.system.labels.stateDir"),
      value: systemInfo?.cyberos.stateDir ?? unavailable,
      mono: true
    },
    {
      label: t("settings.system.labels.databasePath"),
      value: systemInfo?.cyberos.databasePath ?? unavailable,
      mono: true
    }
  ];

  return (
    <div className="settings-content-body settings-overview">
      <Section className="settings-section-card settings-identity-card" icon={<MonitorCog aria-hidden="true" size={18} />} title={t("settings.overview.systemProfile")} description={t("settings.overview.systemProfileDescription")}>
        <div className="settings-metric-grid settings-system-metric-grid">
          {metricItems.map((item) => (
            <article key={String(item.label)}>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </article>
          ))}
        </div>
      </Section>

      <div className="settings-page-grid settings-overview-details">
        {volumeErrors.length ? <Notice className="settings-inline-alert" role="alert" tone="warning" actions={<UiButton variant="secondary" type="button" onClick={onRetry}>{t("common.actions.refresh")}</UiButton>}>
          {volumeErrors.map(volume => <p key={volume.id}>{`${volume.label}: ${volume.error}`}</p>)}
        </Notice> : null}
        <SettingsInfoCard
          icon={<Cpu aria-hidden="true" size={18} />}
          title={t("settings.overview.hardwareTitle")}
          description={t("settings.overview.hardwareDescription")}
          rows={hardwareRows}
        >
          {!systemInfo ? (
            <Notice className="settings-inline-alert" role="status" tone="warning">
              {loading ? t("common.states.loading") : t("settings.overview.runtimeUnavailable")}
            </Notice>
          ) : null}
        </SettingsInfoCard>

        <SettingsInfoCard
          icon={<Server aria-hidden="true" size={18} />}
          title={t("settings.overview.serviceTitle")}
          description={t("settings.overview.serviceDescription")}
          rows={serviceRows}
        />

        <SettingsInfoCard
          icon={<MemoryStick aria-hidden="true" size={18} />}
          title={t("settings.overview.processTitle")}
          description={t("settings.overview.processDescription")}
          rows={processRows}
        />

        <SettingsInfoCard
          icon={<HardDrive aria-hidden="true" size={18} />}
          title={t("settings.overview.pathsTitle")}
          description={t("settings.overview.pathsDescription")}
          rows={pathRows}
        />
      </div>
    </div>
  );
}

interface SettingsInfoRow {
  label: string;
  value: string;
  detail?: string;
  mono?: boolean;
}

function SettingsInfoCard({
  icon,
  title,
  description,
  rows,
  children
}: {
  icon: ReactNode;
  title: string;
  description: string;
  rows: SettingsInfoRow[];
  children?: ReactNode;
}) {
  return (
    <Section className="settings-section-card settings-system-card" icon={icon} title={title} description={description}>
      <DescriptionList className="settings-summary-list settings-system-list" items={rows} />
      {children}
    </Section>
  );
}

function formatDuration(
  seconds: number,
  locale: SupportedLocale,
  t: Translate
): string {
  const totalSeconds = Math.max(Math.round(seconds), 0);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const remainingSeconds = totalSeconds % 60;

  if (days > 0) {
    return String(t("settings.system.duration.daysHours", {
      days: formatLocaleNumber(days, locale),
      hours: formatLocaleNumber(hours, locale)
    }));
  }
  if (hours > 0) {
    return String(t("settings.system.duration.hoursMinutes", {
      hours: formatLocaleNumber(hours, locale),
      minutes: formatLocaleNumber(minutes, locale)
    }));
  }
  if (minutes > 0) {
    return String(t("settings.system.duration.minutesSeconds", {
      minutes: formatLocaleNumber(minutes, locale),
      seconds: formatLocaleNumber(remainingSeconds, locale)
    }));
  }
  return String(t("settings.system.duration.seconds", {
    seconds: formatLocaleNumber(remainingSeconds, locale)
  }));
}
