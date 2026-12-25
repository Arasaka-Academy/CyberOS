/**
 * [INPUT]: 宿主架构、可选网络和存储池。
 * [OUTPUT]: 虚拟机创建向导与 ISO 选择器。
 * [POS]: 在提交前逐步校验并组装创建参数。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, DialogHeader, Field, Input, Notice, StatusBadge } from "@cyberos/ui";
import {
  CircleAlert,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  FolderOpen,
  HardDrive,
  Info,
  LoaderCircle,
  MonitorCog,
  Network,
  Server,
  Settings2,
  X
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { VmSummary } from "../../api.js";
import type { SupportedLocale } from "../../i18n/locale.js";
import { initialVmCreateForm, isArmVmArchitecture, validateVmCreateStep, type VmCreateForm } from "../../lib/vm-create-form.js";
import { CustomSelect, type CustomSelectOption } from "../common/CustomSelect.js";
import { ModalPortal } from "../common/ModalPortal.js";
import { Switch } from "../common/Switch.js";
import { StorageFilePickerDialog, type StorageFilePickerPool, type StorageFileSelection } from "./StorageFilePickerDialog.js";
import { useModalDialog } from "./useModalDialog.js";
import type { useVmManagement } from "./useVmManagement.js";

const createSteps = ["createIdentity", "createResources", "createStorageNetwork", "createAdvanced"] as const;

export function VmCreateDialog({
  summary,
  storagePools,
  selectedStoragePoolId,
  locale,
  pendingAction,
  request,
  onClose
}: {
  summary: VmSummary | null;
  storagePools: StorageFilePickerPool[];
  selectedStoragePoolId: string;
  locale: SupportedLocale;
  pendingAction: string | null;
  request: ReturnType<typeof useVmManagement>["request"];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const host = summary?.host;
  const isArmHost = isArmVmArchitecture(host?.architecture);
  const createDialogRef = useModalDialog<HTMLFormElement>(onClose, Boolean(pendingAction));
  const [isoPickerOpen, setIsoPickerOpen] = useState(false);
  const [createStep, setCreateStep] = useState(1);
  const [furthestCreateStep, setFurthestCreateStep] = useState(1);
  const [wizardError, setWizardError] = useState<string | null>(null);
  const [form, setForm] = useState<VmCreateForm>(() =>
    initialVmCreateForm(host?.networkName ?? summary?.networks.find((network) => network.state === "active")?.name ?? "default", host?.architecture)
  );

  async function createVm(event: FormEvent) {
    event.preventDefault();
    const validation = validateVmCreateStep(4, form, t);
    if (validation) {
      setWizardError(validation);
      return;
    }
    const mediaPath = form.mediaMode === "iso" ? form.isoPath.trim() : form.diskPath.trim();
    if (!form.name.trim() || !mediaPath) return;
    const created = await request("create", form.name.trim(), {
      vcpu: Number(form.vcpu),
      memoryBytes: Number(form.memoryGiB) * 1024 ** 3,
      diskSizeBytes: Number(form.diskGiB) * 1024 ** 3,
      ...(form.osVariant.trim() ? { osVariant: form.osVariant.trim() } : {}),
      ...(form.cpuMode ? { cpuMode: form.cpuMode } : {}),
      ...(form.cpuMode === "custom" && form.cpuModel.trim() ? { cpuModel: form.cpuModel.trim() } : {}),
      ...(form.customTopology ? { vcpuTopology: { sockets: Number(form.sockets), cores: Number(form.cores), threads: Number(form.threads) } } : {}),
      memoryBacking: form.memoryBacking,
      ...(form.mediaMode === "iso"
        ? {
            isoPath: mediaPath,
            isoStoragePoolId: form.isoStoragePoolId
          }
        : { diskPath: mediaPath }),
      networkName: form.network,
      networkModel: form.networkModel,
      ...(form.macAddress.trim() ? { macAddress: form.macAddress.trim() } : {}),
      diskBus: form.diskBus,
      diskCache: form.diskCache,
      diskDiscard: form.diskDiscard,
      firmware: form.firmware,
      ...(form.machineType.trim() ? { machineType: form.machineType.trim() } : {}),
      graphics: form.graphics,
      videoModel: form.videoModel,
      bootMenu: form.bootMenu,
      autostart: form.autostart
    });
    if (created) onClose();
  }

  function advanceWizard() {
    const validation = validateVmCreateStep(createStep, form, t);
    if (validation) {
      setWizardError(validation);
      return;
    }
    setWizardError(null);
    const nextStep = Math.min(4, createStep + 1);
    setCreateStep(nextStep);
    setFurthestCreateStep((current) => Math.max(current, nextStep));
  }

  function retreatWizard() {
    setWizardError(null);
    setCreateStep((current) => Math.max(1, current - 1));
  }

  function updateCreateForm<Key extends keyof VmCreateForm>(key: Key, value: VmCreateForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setWizardError(null);
  }

  function selectField<
    Key extends "cpuMode" | "memoryBacking" | "diskBus" | "diskCache" | "diskDiscard" | "network" | "networkModel" | "graphics" | "videoModel"
  >(key: Key, label: string, options: Array<VmCreateForm[Key] | CustomSelectOption<VmCreateForm[Key]>>, hint?: string) {
    return (
      <Field className="create-form-field" label={label} hint={hint}>
        <CustomSelect<VmCreateForm[Key]>
          value={form[key]}
          onChange={(value) => updateCreateForm(key, value)}
          ariaLabel={label}
          options={options.map((item) => (typeof item === "string" ? { value: item, label: item } : item))}
        />
      </Field>
    );
  }

  function selectIso(selection: StorageFileSelection) {
    setForm((current) => ({
      ...current,
      isoPath: selection.path,
      isoStoragePoolId: selection.storagePoolId
    }));
    setIsoPickerOpen(false);
  }

  return (
    <>
      <ModalPortal
        className="management-dialog-backdrop"
        role="presentation"
        onRequestClose={onClose}
        closeDisabled={Boolean(pendingAction)}
        onMouseDown={(event) => event.currentTarget === event.target && onClose()}
      >
        <form
          ref={createDialogRef}
          tabIndex={-1}
          className="management-dialog create-form-dialog"
          onSubmit={(event) => void createVm(event)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-form-title"
        >
          <DialogHeader
            className="create-form-dialog-header"
            title={t("workspace.management.virtualMachines.create")}
            description={t("workspace.management.virtualMachines.createDescription")}
            headingLevel={3}
            headingId="create-form-title"
            actions={
              <>
                <span className="create-form-icon" aria-hidden="true">
                  <MonitorCog size={20} />
                </span>
                <span className="eyebrow">{t("workspace.management.virtualMachines.eyebrow")}</span>
                <UiButton
                  variant="ghost"
                  iconOnly
                  type="button"
                  className="management-icon-action"
                  onClick={onClose}
                  aria-label={String(t("editor.close"))}
                  data-tooltip={String(t("editor.close"))}
                >
                  <X size={16} />
                </UiButton>
              </>
            }
          />
          <div className="create-form-dialog-body">
            <div className="create-form-host-strip">
              <StatusBadge className="management-status-pill" data-state="ready">
                <CircleCheck size={13} />
                {t("workspace.management.virtualMachines.readyDetail")}
              </StatusBadge>
              <span>
                <Cpu size={14} />
                {host?.cpuCount ?? "-"} {t("workspace.management.virtualMachines.createHostCpu")}
              </span>
              <span>
                <Server size={14} />
                {host?.architecture ?? "-"} {t("workspace.management.virtualMachines.createArchitecture")}
              </span>
              <span>
                <Network size={14} />
                {summary?.networks.length ?? 0} {t("workspace.management.virtualMachines.createNetworks")}
              </span>
            </div>
            <nav className="create-form-stepper" aria-label={String(t("workspace.management.virtualMachines.createSteps"))}>
              {createSteps.map((key, index) => {
                const step = index + 1;
                const state = step === createStep ? "current" : step < createStep || step <= furthestCreateStep ? "complete" : "upcoming";
                return (
                  <UiButton
                    variant="ghost"
                    key={key}
                    type="button"
                    data-state={state}
                    aria-current={step === createStep ? "step" : undefined}
                    disabled={step > furthestCreateStep}
                    onClick={() => {
                      setCreateStep(step);
                      setWizardError(null);
                    }}
                  >
                    <span>{step < createStep || step < furthestCreateStep ? <CircleCheck size={13} /> : step}</span>
                    <strong>{t(`workspace.management.virtualMachines.${key}`)}</strong>
                  </UiButton>
                );
              })}
            </nav>

            {createStep === 1 ? (
              <section className="create-form-section create-form-stage">
                <div className="create-form-section-heading">
                  <span>01</span>
                  <div>
                    <h4>{t("workspace.management.virtualMachines.createIdentity")}</h4>
                    <p>{t("workspace.management.virtualMachines.createIdentityDetail")}</p>
                  </div>
                </div>
                <div className="create-form-field-grid create-form-field-grid-two">
                  <Field
                    className="create-form-field"
                    label={t("workspace.management.virtualMachines.name")}
                    hint={t("workspace.management.virtualMachines.createNameHint")}
                  >
                    <Input
                      value={form.name}
                      onChange={(event) => updateCreateForm("name", event.target.value)}
                      pattern="[A-Za-z0-9][A-Za-z0-9_.-]{0,62}"
                      placeholder="home-lab"
                      autoFocus
                    />
                  </Field>
                  <Field
                    className="create-form-field"
                    label={t("workspace.management.virtualMachines.osVariant")}
                    hint={t("workspace.management.virtualMachines.osVariantHint")}
                  >
                    <Input value={form.osVariant} onChange={(event) => updateCreateForm("osVariant", event.target.value)} placeholder="ubuntu24.04" />
                  </Field>
                </div>
              </section>
            ) : null}

            {createStep === 2 ? (
              <section className="create-form-section create-form-stage">
                <div className="create-form-section-heading">
                  <span>02</span>
                  <div>
                    <h4>{t("workspace.management.virtualMachines.createResources")}</h4>
                    <p>{t("workspace.management.virtualMachines.createResourcesDetail")}</p>
                  </div>
                </div>
                <div className="create-form-field-grid">
                  <Field
                    className="create-form-field"
                    label={t("workspace.management.virtualMachines.createVcpu")}
                    hint={t("workspace.management.virtualMachines.createVcpuHint")}
                  >
                    <Input type="number" min="1" max="128" value={form.vcpu} onChange={(event) => updateCreateForm("vcpu", event.target.value)} />
                  </Field>
                  <Field
                    className="create-form-field"
                    label={
                      <>
                        {t("workspace.management.virtualMachines.memory")} <em>GiB</em>
                      </>
                    }
                    hint={t("workspace.management.virtualMachines.createMemoryHint")}
                  >
                    <Input
                      type="number"
                      min="0.25"
                      max="1024"
                      step="0.25"
                      value={form.memoryGiB}
                      onChange={(event) => updateCreateForm("memoryGiB", event.target.value)}
                    />
                  </Field>
                  {selectField(
                    "cpuMode",
                    t("workspace.management.virtualMachines.cpuMode"),
                    ["host-model", "host-passthrough", { value: "custom", label: t("workspace.management.virtualMachines.custom") }],
                    t("workspace.management.virtualMachines.cpuModeHint")
                  )}
                  {form.cpuMode === "custom" ? (
                    <Field
                      className="create-form-field"
                      label={t("workspace.management.virtualMachines.cpuModel")}
                      hint={t("workspace.management.virtualMachines.cpuModelHint")}
                    >
                      <Input
                        value={form.cpuModel}
                        onChange={(event) => updateCreateForm("cpuModel", event.target.value)}
                        placeholder="Skylake-Client"
                      />
                    </Field>
                  ) : null}
                  {selectField(
                    "memoryBacking",
                    t("workspace.management.virtualMachines.memoryBacking"),
                    [
                      { value: "default", label: t("workspace.management.virtualMachines.systemDefault") },
                      { value: "hugepages", label: "HugePages" }
                    ],
                    t("workspace.management.virtualMachines.memoryBackingHint")
                  )}
                </div>
                <Switch
                  className="create-form-toggle"
                  checked={form.customTopology}
                  onCheckedChange={(customTopology) => updateCreateForm("customTopology", customTopology)}
                  label={<strong>{t("workspace.management.virtualMachines.customTopology")}</strong>}
                  description={t("workspace.management.virtualMachines.customTopologyHint")}
                />
                {form.customTopology ? (
                  <div className="create-form-field-grid create-form-topology">
                    {(["sockets", "cores", "threads"] as const).map((field) => (
                      <Field key={field} className="create-form-field" label={t(`workspace.management.virtualMachines.${field}`)}>
                        <Input
                          type="number"
                          min="1"
                          max={field === "cores" ? "128" : "16"}
                          value={form[field]}
                          onChange={(event) => updateCreateForm(field, event.target.value)}
                        />
                      </Field>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {createStep === 3 ? (
              <section className="create-form-section create-form-stage">
                <div className="create-form-section-heading">
                  <span>03</span>
                  <div>
                    <h4>{t("workspace.management.virtualMachines.createStorageNetwork")}</h4>
                    <p>{t("workspace.management.virtualMachines.createStorageNetworkDetail")}</p>
                  </div>
                </div>
                <div className="create-form-segmented" role="tablist" aria-label={String(t("workspace.management.virtualMachines.createSource"))}>
                  <UiButton
                    variant="ghost"
                    type="button"
                    role="tab"
                    aria-selected={form.mediaMode === "iso"}
                    className={form.mediaMode === "iso" ? "is-active" : ""}
                    onClick={() => updateCreateForm("mediaMode", "iso")}
                  >
                    <HardDrive size={15} />
                    <span>
                      <strong>{t("workspace.management.virtualMachines.createIsoSource")}</strong>
                      <small>{t("workspace.management.virtualMachines.createIsoSourceDetail")}</small>
                    </span>
                  </UiButton>
                  <UiButton
                    variant="ghost"
                    type="button"
                    role="tab"
                    aria-selected={form.mediaMode === "disk"}
                    className={form.mediaMode === "disk" ? "is-active" : ""}
                    onClick={() => updateCreateForm("mediaMode", "disk")}
                  >
                    <Database size={15} />
                    <span>
                      <strong>{t("workspace.management.virtualMachines.createDiskSource")}</strong>
                      <small>{t("workspace.management.virtualMachines.createDiskSourceDetail")}</small>
                    </span>
                  </UiButton>
                </div>
                {form.mediaMode === "iso" ? (
                  <div className="create-form-field-grid create-form-field-grid-two create-form-path-field">
                    <div className="create-form-field">
                      <span id="create-form-iso-label">{t("workspace.management.virtualMachines.createIsoPath")}</span>
                      <div className="create-form-file-control">
                        <Input
                          value={form.isoPath}
                          readOnly
                          aria-labelledby="create-form-iso-label"
                          placeholder={String(t("workspace.management.virtualMachines.isoPickerPlaceholder"))}
                          onClick={() => setIsoPickerOpen(true)}
                        />
                        <UiButton variant="ghost" type="button" onClick={() => setIsoPickerOpen(true)}>
                          <FolderOpen aria-hidden="true" size={15} />
                          <span>{t("workspace.management.virtualMachines.isoPickerBrowse")}</span>
                        </UiButton>
                      </div>
                      <small>{t("workspace.management.virtualMachines.createIsoPathHint")}</small>
                    </div>
                    <Field
                      className="create-form-field"
                      label={
                        <>
                          {t("workspace.management.virtualMachines.disk")} <em>GiB</em>
                        </>
                      }
                      hint={t("workspace.management.virtualMachines.createDiskHint")}
                    >
                      <Input
                        type="number"
                        min="1"
                        max="65536"
                        value={form.diskGiB}
                        onChange={(event) => updateCreateForm("diskGiB", event.target.value)}
                      />
                    </Field>
                  </div>
                ) : (
                  <Field
                    className="create-form-field create-form-path-field"
                    label={t("workspace.management.virtualMachines.createDiskPath")}
                    hint={t("workspace.management.virtualMachines.createDiskPathHint")}
                  >
                    <Input
                      value={form.diskPath}
                      onChange={(event) => updateCreateForm("diskPath", event.target.value)}
                      placeholder="/cyberos/vm/existing.qcow2"
                    />
                  </Field>
                )}
                <div className="create-form-subsection">
                  <h5>{t("workspace.management.virtualMachines.diskOptions")}</h5>
                  <div className="create-form-field-grid">
                    {selectField("diskBus", t("workspace.management.virtualMachines.diskBus"), ["virtio", "scsi", "sata", "ide"])}
                    {selectField("diskCache", t("workspace.management.virtualMachines.diskCache"), [
                      "none",
                      "writeback",
                      "writethrough",
                      "directsync",
                      "unsafe"
                    ])}
                    {selectField("diskDiscard", "Discard", ["ignore", "unmap"])}
                  </div>
                </div>
                <div className="create-form-subsection">
                  <h5>{t("workspace.management.virtualMachines.createNetwork")}</h5>
                  <div className="create-form-field-grid">
                    {selectField(
                      "network",
                      t("workspace.management.virtualMachines.network"),
                      (summary?.networks.length ? summary.networks : [{ name: "default", state: "unknown", mode: "nat" as const }]).map(
                        (network) => ({ value: network.name, label: `${network.name} · ${network.mode} · ${network.state}` })
                      )
                    )}
                    {selectField("networkModel", t("workspace.management.virtualMachines.networkModel"), ["virtio", "e1000", "rtl8139"])}
                    <Field
                      className="create-form-field"
                      label={t("workspace.management.virtualMachines.macAddress")}
                      hint={t("workspace.management.virtualMachines.macAddressHint")}
                    >
                      <Input
                        value={form.macAddress}
                        onChange={(event) => updateCreateForm("macAddress", event.target.value)}
                        placeholder="52:54:00:12:34:56"
                      />
                    </Field>
                  </div>
                </div>
              </section>
            ) : null}

            {createStep === 4 ? (
              <section className="create-form-section create-form-stage">
                <div className="create-form-section-heading">
                  <span>04</span>
                  <div>
                    <h4>{t("workspace.management.virtualMachines.createAdvanced")}</h4>
                    <p>{t("workspace.management.virtualMachines.createAdvancedDetail")}</p>
                  </div>
                </div>
                <div className="create-form-field-grid">
                  <label className="create-form-field">
                    {t("workspace.management.virtualMachines.firmware")}
                    <CustomSelect
                      value={form.firmware}
                      onChange={(selectedValue) => updateCreateForm("firmware", selectedValue as VmCreateForm["firmware"])}
                      ariaLabel={`${t("workspace.management.virtualMachines.firmware")}${isArmHost ? <small>{t("workspace.management.virtualMachines.firmwareArmHint")}</small> : null}`}
                      options={[
                        { value: "bios", label: "BIOS", disabled: isArmHost },
                        { value: "uefi", label: "UEFI" }
                      ]}
                    />
                    {isArmHost ? <small>{t("workspace.management.virtualMachines.firmwareArmHint")}</small> : null}
                  </label>
                  <Field
                    className="create-form-field"
                    label={t("workspace.management.virtualMachines.machineType")}
                    hint={t("workspace.management.virtualMachines.machineTypeHint")}
                  >
                    <Input value={form.machineType} onChange={(event) => updateCreateForm("machineType", event.target.value)} placeholder="q35" />
                  </Field>
                  {selectField("graphics", t("workspace.management.virtualMachines.graphics"), [
                    "none",
                    { value: "spice", label: "SPICE" },
                    { value: "vnc", label: "VNC" }
                  ])}
                  {selectField("videoModel", t("workspace.management.virtualMachines.videoModel"), ["none", "virtio", "qxl", "vga"])}
                </div>
                <div className="create-form-toggle-grid">
                  <Switch
                    className="create-form-toggle"
                    checked={form.bootMenu}
                    onCheckedChange={(bootMenu) => updateCreateForm("bootMenu", bootMenu)}
                    label={<strong>{t("workspace.management.virtualMachines.bootMenu")}</strong>}
                    description={t("workspace.management.virtualMachines.bootMenuHint")}
                  />
                  <Switch
                    className="create-form-toggle"
                    checked={form.autostart}
                    onCheckedChange={(autostart) => updateCreateForm("autostart", autostart)}
                    label={<strong>{t("workspace.management.virtualMachines.autostart")}</strong>}
                    description={t("workspace.management.virtualMachines.autostartHint")}
                  />
                </div>
                <div className="create-form-summary">
                  <div>
                    <span>{t("workspace.management.virtualMachines.name")}</span>
                    <strong>{form.name}</strong>
                  </div>
                  <div>
                    <span>{t("workspace.management.virtualMachines.createResources")}</span>
                    <strong>
                      {form.vcpu} vCPU · {form.memoryGiB} GiB
                    </strong>
                  </div>
                  <div>
                    <span>{t("workspace.management.virtualMachines.createSource")}</span>
                    <strong data-tooltip={form.mediaMode === "iso" ? form.isoPath : form.diskPath}>
                      {form.mediaMode === "iso" ? form.isoPath : form.diskPath}
                    </strong>
                  </div>
                  <div>
                    <span>{t("workspace.management.virtualMachines.network")}</span>
                    <strong>
                      {form.network} · {form.networkModel}
                    </strong>
                  </div>
                  <div>
                    <span>{t("workspace.management.virtualMachines.firmware")}</span>
                    <strong>
                      {form.firmware.toUpperCase()} · {form.graphics}
                    </strong>
                  </div>
                </div>
                <div className="create-form-review">
                  <Info size={16} />
                  <div>
                    <strong>{t("workspace.management.virtualMachines.createDirectTitle")}</strong>
                    <p>{t("workspace.management.virtualMachines.createDirectDetail")}</p>
                  </div>
                </div>
              </section>
            ) : null}

            {wizardError ? (
              <Notice className="create-form-error" role="alert" tone="danger" icon={<CircleAlert size={14} />}>
                {wizardError}
              </Notice>
            ) : null}
          </div>
          <DialogActions className="create-form-dialog-footer">
            <span>
              {t("workspace.management.virtualMachines.stepCounter", { current: createStep, total: 4 })} ·{" "}
              {form.name || t("workspace.management.virtualMachines.createReviewPlaceholder")}
            </span>
            <div>
              <UiButton variant="secondary" type="button" onClick={onClose} disabled={pendingAction !== null} className="secondary-button">
                {t("common.actions.cancel")}
              </UiButton>
              {createStep > 1 ? (
                <UiButton variant="secondary" type="button" onClick={retreatWizard} disabled={pendingAction !== null} className="secondary-button">
                  <ChevronLeft size={14} />
                  {t("workspace.management.virtualMachines.previous")}
                </UiButton>
              ) : null}
              {createStep < 4 ? (
                <UiButton
                  variant="primary"
                  type="button"
                  className="primary-button create-form-submit"
                  onClick={(event) => {
                    event.preventDefault();
                    advanceWizard();
                  }}
                >
                  <span>{t("workspace.management.virtualMachines.next")}</span>
                  <ChevronRight size={14} />
                </UiButton>
              ) : (
                <UiButton
                  variant="primary"
                  type="submit"
                  className="primary-button create-form-submit"
                  disabled={pendingAction !== null}
                  aria-busy={pendingAction === `create:${form.name.trim()}` || undefined}
                >
                  {pendingAction === `create:${form.name.trim()}` ? (
                    <>
                      <LoaderCircle className="spin" size={14} />
                      {t("workspace.management.virtualMachines.creating")}
                    </>
                  ) : (
                    <>
                      <Settings2 size={14} />
                      {t("workspace.management.virtualMachines.createNow")}
                    </>
                  )}
                </UiButton>
              )}
            </div>
          </DialogActions>
        </form>
      </ModalPortal>
      {isoPickerOpen ? (
        <StorageFilePickerDialog
          pools={storagePools}
          initialPoolId={form.isoStoragePoolId || selectedStoragePoolId}
          locale={locale}
          onCancel={() => setIsoPickerOpen(false)}
          onSelect={selectIso}
        />
      ) : null}
    </>
  );
}
