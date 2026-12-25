/**
 * [INPUT]: 模型服务表单、已配置的凭据状态、加载和提交回调。
 * [OUTPUT]: 服务商、地址、模型及密钥设置。
 * [POS]: 模型服务设置页，保留密钥替换与清除的独立草稿。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogActions, Field, Input, Section } from "@cyberos/ui";
import { Check, LoaderCircle } from "lucide-react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { ModelProviderSettings } from "../../api.js";
import { providerLabel, type ModelProviderFormState } from "../../config/settings.js";
import { CustomSelect } from "../common/CustomSelect.js";
import { SettingsSecretField } from "./SettingsSecretField.js";

const PROVIDER_OPTIONS = ["openai", "anthropic"] as const;

export function SettingsModelProvidersPage({
  form,
  settings,
  loading,
  saving,
  onFormChange,
  onSubmit,
  onClose
}: {
  form: ModelProviderFormState;
  settings: ModelProviderSettings | null;
  loading: boolean;
  saving: boolean;
  onFormChange: (form: ModelProviderFormState) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const providerOptions = PROVIDER_OPTIONS.map(provider => ({ value: provider, label: providerLabel(provider, t) }));

  return (
    <form className="settings-form" onSubmit={onSubmit}>
      <div className="settings-content-body">
        <div className="settings-page-grid settings-provider-grid">
          <Section className="settings-section-card" title={t("settings.modelProvider.profileTitle")} description={t("settings.modelProvider.profileDescription")}>
            <fieldset className="settings-field-grid" disabled={loading || saving}>
              <Field className="settings-preference-field" htmlFor="model-provider" label={t("settings.modelProvider.provider")}>
                <CustomSelect
                  id="model-provider"
                  value={form.providerName}
                  options={providerOptions}
                  onChange={(providerName) =>
                    onFormChange({
                      ...form,
                      providerName
                    })
                  }
                  ariaLabel={t("settings.modelProvider.provider")}
                />
              </Field>
              <Field className="settings-field-wide" label={t("settings.modelProvider.baseUrl")}>
                <Input
                  value={form.baseUrl}
                  onChange={(event) =>
                    onFormChange({
                      ...form,
                      baseUrl: event.target.value
                    })
                  }
                  placeholder="https://api.example.com/v1"
                />
              </Field>
              <Field className="settings-field-wide" label={t("settings.modelProvider.model")}>
                <Input
                  value={form.model}
                  onChange={(event) =>
                    onFormChange({
                      ...form,
                      model: event.target.value
                    })
                  }
                  placeholder="provider/model-name"
                />
              </Field>
            </fieldset>
          </Section>
          <Section className="settings-section-card" title={t("settings.modelProvider.credentialsTitle")} description={t("settings.modelProvider.credentialsDescription")}>
            <fieldset className="settings-field-grid settings-field-grid-single" disabled={loading || saving}>
              <SettingsSecretField
                id="model-provider-api-key"
                label={t("settings.modelProvider.apiKey")}
                help={t("settings.modelProvider.apiKeyNote")}
                value={form.apiKey}
                configured={settings?.apiKeyConfigured ?? false}
                clearSaved={form.clearApiKey}
                placeholder={settings?.apiKeyConfigured
                  ? t("settings.modelProvider.configuredPlaceholder")
                  : t("settings.modelProvider.notConfiguredPlaceholder")}
                clearLabel={t("settings.modelProvider.clearApiKey")}
                onChange={(apiKey, clearApiKey) => onFormChange({ ...form, apiKey, clearApiKey })}
              />
            </fieldset>
          </Section>
        </div>
      </div>
      <DialogActions className="settings-actions">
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
      </DialogActions>
    </form>
  );
}
