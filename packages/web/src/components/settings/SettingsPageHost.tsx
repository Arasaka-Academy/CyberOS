/**
 * [INPUT]: 可见分类、设置资源和保存状态。
 * [OUTPUT]: 当前页、局部重试、模块加载和错误反馈。
 * [POS]: 设置正文宿主，切换页面时隔离模块失败，外壳与偏好页保持可用。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button, Notice } from "@cyberos/ui";
import { Component, Suspense, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { settingsSection } from "../../config/settings-registry.js";
import { SETTINGS_PAGES, SettingsBodySkeleton, resourcePending } from "./settings-pages.js";
import type { SettingsModalProps } from "./SettingsTypes.js";

export function SettingsPageHost(props: SettingsModalProps & { compact: boolean }) {
  const { activeSection, resourceStates, onResourceRetry, saveError } = props;
  const { t } = useTranslation();
  const { Page, local } = SETTINGS_PAGES[activeSection];
  if (local) return <Page context={props} state="ready" />;

  const { resources, required } = settingsSection(activeSection);
  const errors = resources.filter(key => resourceStates[key].status === "error");
  const pending = required.some(key => resourcePending(resourceStates[key]));
  const failed = required.some(key => resourceStates[key].status === "error");

  return <>
    {saveError ? <div className="settings-content-body settings-resource-errors">
      <Notice tone="danger" role="alert">{saveError}</Notice>
    </div> : null}
    {errors.length ? <div className="settings-content-body settings-resource-errors">
      {errors.map(key => <Notice key={key} className="settings-inline-alert" tone="danger" role="alert" data-settings-resource={key}>
        <span>{t(`settings.loading.resources.${key}`)}: {resourceStates[key].error}</span>
        <Button variant="secondary" type="button" onClick={() => onResourceRetry(key)}>{t("settings.loading.retry")}</Button>
      </Notice>)}
    </div> : null}
    <SettingsDetailBoundary key={activeSection} fallback={<div className="settings-content-body">
      <Notice tone="danger" role="alert">{t("settings.loading.moduleFailed")}</Notice>
      <Button variant="secondary" type="button" onClick={() => window.location.reload()}>{t("settings.loading.reloadPage")}</Button>
    </div>}>
      <Suspense fallback={<SettingsBodySkeleton />}>
        <Page context={props} state={pending ? "pending" : failed ? "failed" : "ready"} />
      </Suspense>
    </SettingsDetailBoundary>
  </>;
}

class SettingsDetailBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
