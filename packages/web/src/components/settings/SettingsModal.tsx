/**
 * [INPUT]: 依赖设置导航定义、业务资源与共享模态层。
 * [OUTPUT]: 提供桌面和移动设置入口与分组导航。
 * [POS]: 设置外壳，保留跨布局搜索词、焦点、关闭、移动返回与当前页可见性。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, DialogHeader } from "@cyberos/ui";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Settings, X } from "lucide-react";
import { ModalPortal } from "../common/ModalPortal.js";
import { useContentReveal } from "../common/useContentReveal.js";
import { MobileAppHeader, useAppHeadingFocus } from "../../mobile/MobileAppHeader.js";
import { useMobileBack, useMobileNavigation } from "../../mobile/MobileNavigation.js";
import { settingsSectionDescription, settingsSectionTitle } from "../../config/settings.js";
import { settingsSection } from "../../config/settings-registry.js";
import { SettingsNavigation, SettingsSectionIcon } from "./SettingsNavigation.js";
import { SettingsPageHost } from "./SettingsPageHost.js";
import type { SettingsModalProps } from "./SettingsTypes.js";

export function SettingsModal(props: SettingsModalProps) {
  const { activeSection, onClose, onSectionChange, onSectionVisible } = props;
  const { t } = useTranslation();
  const compact = useMobileNavigation()?.compact ?? false;
  const headingRef = useAppHeadingFocus();
  const [mobileDetail, setMobileDetail] = useState(activeSection !== "overview");
  const [search, setSearch] = useState("");
  const dialogRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const activeSectionButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const currentSection = settingsSection(activeSection);
  const detailVisible = !compact || mobileDetail;

  useMobileBack(() => {
    if (!mobileDetail) return false;
    setMobileDetail(false);
    window.requestAnimationFrame(() => activeSectionButtonRef.current?.focus());
    return true;
  }, 10);
  useEffect(() => {
    if (activeSection !== "overview") setMobileDetail(true);
  }, [activeSection]);
  useEffect(() => {
    onSectionVisible(detailVisible ? activeSection : null);
    return () => onSectionVisible(null);
  }, [activeSection, detailVisible, onSectionVisible]);
  useContentReveal(bodyRef, { enabled: detailVisible, transitionKey: activeSection });

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      if (compact) headingRef.current?.focus({ preventScroll: true });
      else searchInputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      const previousFocus = previousFocusRef.current;
      if (previousFocus?.isConnected) {
        window.requestAnimationFrame(() => previousFocus.focus());
      }
    };
  }, [compact, headingRef]);

  function handleDialogKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (compact) return;
    const topmostDialog = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')]
      .filter((dialog) => dialog.isConnected && !dialog.hidden).at(-1);
    if (topmostDialog && topmostDialog !== event.currentTarget) return;
    if (event.target instanceof Node && !event.currentTarget.contains(event.target)) return;
    if (event.key === "Escape" && !event.defaultPrevented) {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    ) ?? [])].filter((element) => element.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) {
      event.preventDefault();
      dialogRef.current?.focus();
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const content = (
    <section
      ref={dialogRef}
      className={`settings-modal settings-center${compact ? " mobile-settings-page" : ""}`}
      data-settings-view={mobileDetail ? "detail" : "list"}
      role={compact ? undefined : "dialog"}
      aria-modal={compact ? undefined : "true"}
      aria-labelledby="settings-title"
      tabIndex={-1}
      onKeyDown={handleDialogKeyDown}
      onMouseDown={(event) => event.stopPropagation()}
    >
      {compact ? <MobileAppHeader
        className="mobile-settings-header"
        icon={mobileDetail ? <SettingsSectionIcon id={currentSection.id} /> : <Settings size={20} />}
        title={mobileDetail ? settingsSectionTitle(currentSection, t) : t("common.actions.systemSettings")}
        subtitle={mobileDetail ? settingsSectionDescription(currentSection, t) : t("mobile.settingsDescription")}
        headingRef={headingRef}
        titleId="settings-title"
      /> : null}
      <SettingsNavigation
        activeSection={activeSection}
        search={search}
        onSearchChange={setSearch}
        onSelect={id => { onSectionChange(id); setMobileDetail(true); }}
        searchInputRef={searchInputRef}
        activeSectionButtonRef={activeSectionButtonRef}
      />

      {detailVisible ? <section className="settings-content" data-settings-section={activeSection}>
        {!compact ? <DialogHeader
          className="settings-content-header"
          icon={<SettingsSectionIcon id={activeSection} />}
          title={settingsSectionTitle(currentSection, t)}
          description={settingsSectionDescription(currentSection, t)}
          headingId="settings-title"
          actions={
            <UiButton iconOnly variant="ghost"
              type="button"
              onClick={onClose}
              data-tooltip={t("common.actions.closeSettings")}
              aria-label={t("common.actions.closeSettings")}
            >
              <X aria-hidden="true" size={18} />
            </UiButton>
          }
        /> : null}
        <div ref={bodyRef} className="settings-detail">
          <SettingsPageHost {...props} compact={compact} />
        </div>
      </section> : null}
    </section>
  );
  return compact ? content : <ModalPortal className="settings-backdrop" role="presentation" onMouseDown={onClose} onRequestClose={onClose}>{content}</ModalPortal>;
}
