/**
 * [INPUT]: 磁盘和完整存储摘要。
 * [OUTPUT]: 磁盘行、容量、分区及 SMART 明细。
 * [POS]: 系统存储的磁盘信息展示。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogHeader } from "@cyberos/ui";
import { HardDrive, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { StorageSummary } from "../../api.js";
import { formatLocaleNumber } from "../../i18n/format.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { type Translate, DetailFact, formatNullableNumber } from "./ManagementWidgets.js";
import { SmartStatusChart, DiskCapacityChart } from "./StorageHealthCharts.js";
import {
  type StorageDisk,
  formatNullableBytes,
  smartHealthLabel,
  diskCapacityUsage,
  diskCapacitySource,
  storageMediaLabel,
  formatBoolean,
  formatTemperature,
  formatHours,
  formatPercentValue
} from "./storage-presentation.js";

export function StorageDiskDetailsModal({
  disk,
  summary,
  locale,
  t,
  onClose
}: {
  disk: StorageDisk;
  summary: StorageSummary;
  locale: SupportedLocale;
  t: Translate;
  onClose: () => void;
}) {
  const capacity = diskCapacityUsage(disk, summary);
  const smart = disk.smart;
  const deviceFacts = [
    { id: "model", label: t("workspace.management.storage.diskFacts.model"), value: disk.model ?? t("common.dash") },
    { id: "serial", label: t("workspace.management.storage.diskFacts.serial"), value: disk.serial ?? t("common.dash") },
    { id: "protocol", label: t("workspace.management.storage.diskFacts.protocol"), value: smart.protocol ?? disk.transport ?? t("common.dash") },
    { id: "firmware", label: t("workspace.management.storage.diskFacts.firmware"), value: smart.firmwareVersion ?? t("common.dash") },
    { id: "media", label: t("workspace.management.storage.diskFacts.media"), value: storageMediaLabel(disk, t) },
    { id: "capacity", label: t("workspace.management.storage.diskFacts.capacity"), value: formatNullableBytes(disk.sizeBytes, locale, t) }
  ];
  const smartFacts = [
    { id: "available", label: t("workspace.management.storage.smartFacts.available"), value: formatBoolean(smart.available, t) },
    { id: "enabled", label: t("workspace.management.storage.smartFacts.enabled"), value: formatBoolean(smart.enabled, t) },
    { id: "temperature", label: t("workspace.management.storage.smartFacts.temperature"), value: formatTemperature(smart.temperatureCelsius, locale, t) },
    { id: "temperatureMin", label: t("workspace.management.storage.smartFacts.temperatureMin"), value: formatTemperature(smart.temperatureMinCelsius, locale, t) },
    { id: "temperatureMax", label: t("workspace.management.storage.smartFacts.temperatureMax"), value: formatTemperature(smart.temperatureMaxCelsius, locale, t) },
    { id: "powerOn", label: t("workspace.management.storage.smartFacts.powerOn"), value: formatHours(smart.powerOnHours, locale, t) },
    { id: "powerCycles", label: t("workspace.management.storage.smartFacts.powerCycles"), value: formatNullableNumber(smart.powerCycleCount, locale, t) },
    { id: "errors", label: t("workspace.management.storage.smartFacts.errors"), value: formatNullableNumber(smart.errorCount, locale, t) },
    { id: "selfTest", label: t("workspace.management.storage.smartFacts.selfTest"), value: smart.selfTestStatus ?? t("common.dash") }
  ];
  const nvmeFacts = [
    { id: "lifeUsed", label: t("workspace.management.storage.smartFacts.lifeUsed"), value: formatPercentValue(smart.percentageUsed, locale, t) },
    { id: "spare", label: t("workspace.management.storage.smartFacts.spare"), value: formatPercentValue(smart.availableSparePercent, locale, t) },
    { id: "spareThreshold", label: t("workspace.management.storage.smartFacts.spareThreshold"), value: formatPercentValue(smart.availableSpareThresholdPercent, locale, t) },
    { id: "unsafeShutdowns", label: t("workspace.management.storage.smartFacts.unsafeShutdowns"), value: formatNullableNumber(smart.unsafeShutdowns, locale, t) },
    { id: "criticalWarning", label: t("workspace.management.storage.smartFacts.criticalWarning"), value: formatNullableNumber(smart.criticalWarning, locale, t) },
    { id: "dataRead", label: t("workspace.management.storage.smartFacts.dataRead"), value: formatNullableNumber(smart.dataUnitsRead, locale, t) },
    { id: "dataWritten", label: t("workspace.management.storage.smartFacts.dataWritten"), value: formatNullableNumber(smart.dataUnitsWritten, locale, t) },
    { id: "hostReads", label: t("workspace.management.storage.smartFacts.hostReads"), value: formatNullableNumber(smart.hostReadCommands, locale, t) },
    { id: "hostWrites", label: t("workspace.management.storage.smartFacts.hostWrites"), value: formatNullableNumber(smart.hostWriteCommands, locale, t) },
    { id: "busyTime", label: t("workspace.management.storage.smartFacts.busyTime"), value: formatNullableNumber(smart.controllerBusyMinutes, locale, t) },
    { id: "warningTemperatureTime", label: t("workspace.management.storage.smartFacts.warningTemperatureTime"), value: formatNullableNumber(smart.warningTemperatureTimeMinutes, locale, t) },
    { id: "criticalTemperatureTime", label: t("workspace.management.storage.smartFacts.criticalTemperatureTime"), value: formatNullableNumber(smart.criticalTemperatureTimeMinutes, locale, t) },
    { id: "errorLogEntries", label: t("workspace.management.storage.smartFacts.errorLogEntries"), value: formatNullableNumber(smart.errorLogEntries, locale, t) }
  ].filter((fact) => fact.value !== t("common.dash"));

  return (
    <ModalPortal
      className="management-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
      onRequestClose={onClose}
    >
      <section
        className="management-modal storage-disk-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-disk-details-title"
      >
        <DialogHeader title={disk.path} eyebrow={<>{t("workspace.management.storage.diskDetailsEyebrow")}</>} headingId="storage-disk-details-title" actions={<><UiButton variant="ghost" iconOnly
            type="button"
            className="management-icon-action"
            onClick={onClose}
            data-tooltip={t("common.actions.cancel")}
            aria-label={t("common.actions.cancel")}
          >
            <X aria-hidden="true" size={15} />
          </UiButton></>} />

        <div className="storage-disk-details-body">
          <div className="storage-disk-capacity-overview">
            <DiskCapacityChart usage={capacity} locale={locale} t={t} />
            <div className="storage-disk-capacity-summary">
              <span className="eyebrow">{t("workspace.management.storage.diskCapacityTitle")}</span>
              <strong>{formatNullableBytes(capacity.totalBytes, locale, t)}</strong>
              <p>{diskCapacitySource(capacity, t)}</p>
              <dl>
                <div>
                  <dt>{t("workspace.management.storage.diskCapacityUsed")}</dt>
                  <dd>{formatNullableBytes(capacity.usedBytes, locale, t)}</dd>
                </div>
                <div>
                  <dt>{t("workspace.management.storage.diskCapacityAvailable")}</dt>
                  <dd>{formatNullableBytes(capacity.availableBytes, locale, t)}</dd>
                </div>
              </dl>
            </div>
          </div>

          <section className="storage-disk-detail-section storage-disk-smart-section">
            <DialogHeader title={smartHealthLabel(smart.health, t)} description={t("workspace.management.storage.smartDetailsDescription")} eyebrow={<>SMART</>} headingLevel={3} actions={<><SmartStatusChart health={smart.health} t={t} detail /></>} />
            <div className="storage-disk-detail-facts">
              {smartFacts.map((fact) => <DetailFact key={fact.id} label={fact.label} value={fact.value} />)}
            </div>
            {nvmeFacts.length ? (
              <>
                <h4>{t("workspace.management.storage.nvmeDetailsTitle")}</h4>
                <div className="storage-disk-detail-facts">
                  {nvmeFacts.map((fact) => <DetailFact key={fact.id} label={fact.label} value={fact.value} />)}
                </div>
              </>
            ) : null}
            {smart.message ? <p className="storage-disk-smart-message">{smart.message}</p> : null}
          </section>

          <section className="storage-disk-detail-section">
            <DialogHeader title={t("workspace.management.storage.deviceDetailsTitle")} eyebrow={<>{t("workspace.management.storage.diskDetailsEyebrow")}</>} headingLevel={3} />
            <div className="storage-disk-detail-facts">
              {deviceFacts.map((fact) => <DetailFact key={fact.id} label={fact.label} value={fact.value} />)}
            </div>
          </section>

          <SmartAttributesTable disk={disk} locale={locale} t={t} />
          <SmartSelfTestsTable disk={disk} locale={locale} t={t} />
          <DiskPartitionsTable disk={disk} locale={locale} t={t} />
        </div>
      </section>
    </ModalPortal>
  );
}

function SmartAttributesTable({ disk, locale, t }: { disk: StorageDisk; locale: SupportedLocale; t: Translate }) {
  const attributes = disk.smart.attributes ?? [];
  if (!attributes.length) {
    return null;
  }
  return (
    <section className="storage-disk-detail-section">
      <header>
        <div>
          <span className="eyebrow">SMART</span>
          <h3>{t("workspace.management.storage.smartAttributesTitle")}</h3>
        </div>
        <strong>{formatLocaleNumber(attributes.length, locale)}</strong>
      </header>
      <div className="storage-disk-table-wrap">
        <table className="storage-disk-details-table">
          <thead>
            <tr>
              <th>{t("workspace.management.storage.smartAttributeColumns.id")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.name")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.current")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.worst")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.threshold")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.raw")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.flags")}</th>
              <th>{t("workspace.management.storage.smartAttributeColumns.failed")}</th>
            </tr>
          </thead>
          <tbody>
            {attributes.map((attribute, index) => (
              <tr key={`${attribute.id ?? "attribute"}-${attribute.name}-${index}`} data-state={attribute.whenFailed ? "danger" : "ready"}>
                <td>{formatNullableNumber(attribute.id, locale, t)}</td>
                <td data-tooltip={attribute.name}>{attribute.name}</td>
                <td>{formatNullableNumber(attribute.current, locale, t)}</td>
                <td>{formatNullableNumber(attribute.worst, locale, t)}</td>
                <td>{formatNullableNumber(attribute.threshold, locale, t)}</td>
                <td data-tooltip={attribute.raw ?? t("common.dash")}>{attribute.raw ?? t("common.dash")}</td>
                <td>{attribute.flags ?? t("common.dash")}</td>
                <td>{attribute.whenFailed ?? t("common.dash")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SmartSelfTestsTable({ disk, locale, t }: { disk: StorageDisk; locale: SupportedLocale; t: Translate }) {
  const selfTests = disk.smart.selfTests ?? [];
  if (!selfTests.length) {
    return null;
  }
  return (
    <section className="storage-disk-detail-section">
      <header>
        <div>
          <span className="eyebrow">SMART</span>
          <h3>{t("workspace.management.storage.smartSelfTestsTitle")}</h3>
        </div>
        <strong>{formatLocaleNumber(selfTests.length, locale)}</strong>
      </header>
      <div className="storage-disk-table-wrap">
        <table className="storage-disk-details-table">
          <thead>
            <tr>
              <th>{t("workspace.management.storage.smartSelfTestColumns.number")}</th>
              <th>{t("workspace.management.storage.smartSelfTestColumns.type")}</th>
              <th>{t("workspace.management.storage.smartSelfTestColumns.status")}</th>
              <th>{t("workspace.management.storage.smartSelfTestColumns.remaining")}</th>
              <th>{t("workspace.management.storage.smartSelfTestColumns.lifetime")}</th>
              <th>{t("workspace.management.storage.smartSelfTestColumns.firstError")}</th>
            </tr>
          </thead>
          <tbody>
            {selfTests.map((test, index) => (
              <tr key={`${test.number ?? "test"}-${index}`}>
                <td>{formatNullableNumber(test.number, locale, t)}</td>
                <td>{test.type ?? t("common.dash")}</td>
                <td>{test.status ?? t("common.dash")}</td>
                <td>{formatPercentValue(test.remainingPercent, locale, t)}</td>
                <td>{formatHours(test.lifetimeHours, locale, t)}</td>
                <td>{formatNullableNumber(test.firstErrorLba, locale, t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DiskPartitionsTable({ disk, locale, t }: { disk: StorageDisk; locale: SupportedLocale; t: Translate }) {
  return (
    <section className="storage-disk-detail-section">
      <header>
        <div>
          <span className="eyebrow">{t("workspace.management.storage.diskDetailsEyebrow")}</span>
          <h3>{t("workspace.management.storage.partitionsTitle")}</h3>
        </div>
        <strong>{formatLocaleNumber(disk.partitions.length, locale)}</strong>
      </header>
      {disk.partitions.length ? (
        <div className="storage-disk-table-wrap">
          <table className="storage-disk-details-table">
            <thead>
              <tr>
                <th>{t("workspace.management.storage.partitionColumns.path")}</th>
                <th>{t("workspace.management.storage.partitionColumns.filesystem")}</th>
                <th>{t("workspace.management.storage.partitionColumns.size")}</th>
                <th>{t("workspace.management.storage.partitionColumns.mounts")}</th>
              </tr>
            </thead>
            <tbody>
              {disk.partitions.map((partition) => (
                <tr key={partition.id}>
                  <td data-tooltip={partition.path}>{partition.path}</td>
                  <td>{partition.filesystem ?? t("common.dash")}</td>
                  <td>{formatNullableBytes(partition.sizeBytes, locale, t)}</td>
                  <td data-tooltip={partition.mountpoints.join(", ")}>{partition.mountpoints.join(", ") || t("common.dash")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="storage-disk-detail-empty">{t("workspace.management.storage.noPartitions")}</p>
      )}
    </section>
  );
}

export function StorageDiskRow({
  disk,
  locale,
  onOpen
}: {
  disk: StorageDisk;
  locale: SupportedLocale;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const translate = t as Translate;
  const model = [disk.model, disk.transport].filter(Boolean).join(" · ") || t("common.dash");

  return (
    <article className="management-workload system-storage-disk-row">
      <div className="storage-disk-identity">
        <HardDrive aria-hidden="true" size={18} />
        <div>
          <UiButton variant="ghost"
            type="button"
            className="storage-disk-name-button"
            onClick={onOpen}
            aria-label={t("workspace.management.storage.openDiskDetails", { name: disk.path })}
          >
            {disk.path}
          </UiButton>
          <span data-tooltip={model}>{model}</span>
        </div>
      </div>
      <SmartStatusChart health={disk.smart.health} t={translate} />
      <small data-tooltip={formatNullableBytes(disk.sizeBytes, locale, translate)}>
        {formatNullableBytes(disk.sizeBytes, locale, translate)}
      </small>
    </article>
  );
}
