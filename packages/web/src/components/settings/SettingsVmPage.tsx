/**
 * [INPUT]: 虚拟机表单、加载与保存状态及操作回调。
 * [OUTPUT]: 虚拟机管理启用开关与提交操作。
 * [POS]: 虚拟机设置页，草稿与提交由设置运行时管理。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, Section } from "@cyberos/ui";
import { Check, LoaderCircle } from "lucide-react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { VmSettingsFormState } from "../../config/settings.js";
import { HelpTip } from "../common/HelpTip.js";
import { Switch } from "../common/Switch.js";

export function SettingsVmPage({
  form,
  loading,
  saving,
  onChange,
  onSubmit,
  onClose
}: {
  form: VmSettingsFormState;
  loading: boolean;
  saving: boolean;
  onChange: (form: VmSettingsFormState) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  return (
    <form className="settings-form" onSubmit={onSubmit}>
      <div className="settings-content-body">
        <div className="settings-page-grid settings-docker-grid">
          <Section className="settings-section-card" title={t("settings.virtualMachines.runtimeTitle")} description={t("settings.virtualMachines.runtimeDescription")}>
            <fieldset className="settings-field-grid" disabled={loading || saving}>
              <span className="help-label settings-field-wide">
                <Switch
                  checked={form.enabled}
                  label={t("settings.virtualMachines.enabledField")}
                  onCheckedChange={(enabled) => onChange({ ...form, enabled })}
                />
                <HelpTip label={t("settings.virtualMachines.enabledField")} content={`${t("settings.virtualMachines.enabledDescription")} ${t("settings.virtualMachines.runtimeNote")}`} />
              </span>
            </fieldset>
          </Section>
        </div>
      </div>

      <footer className="settings-actions">
        <span role="status">{saving ? t("common.actions.saving") : null}</span>
        <div>
          <UiButton variant="secondary" className="secondary-button" type="button" onClick={onClose}>
            {t("common.actions.cancel")}
          </UiButton>
          <UiButton variant="primary" className="primary-button" type="submit" disabled={loading || saving} aria-busy={loading || saving || undefined}>
            {saving ? <LoaderCircle aria-hidden="true" size={14} className="is-spinning" /> : <Check aria-hidden="true" size={14} />}
            {t("common.actions.saveChanges")}
          </UiButton>
        </div>
      </footer>
    </form>
  );
}
