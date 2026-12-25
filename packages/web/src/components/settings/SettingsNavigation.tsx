/**
 * [INPUT]: 当前分类、外壳保存的搜索词、导航回调、搜索框与选中项的焦点引用。
 * [OUTPUT]: 桌面与移动共用的分类搜索、分组与选中状态。
 * [POS]: 设置导航，按注册表顺序筛选，保留当前项滚动定位。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Button as UiButton, Input, InputGroup } from "@cyberos/ui";
import { Search, ShieldCheck } from "lucide-react";
import { useEffect, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { SETTINGS_SECTIONS, settingsGroupLabel, settingsSectionDescription, settingsSectionTitle, type SettingsSectionId } from "../../config/settings.js";
import { BrandLogo } from "../common/BrandLogo.js";
import { SETTINGS_PAGES } from "./settings-pages.js";

export function SettingsSectionIcon({ id }: { id: SettingsSectionId }) {
  const { Icon } = SETTINGS_PAGES[id];
  return <Icon aria-hidden="true" size={16} />;
}

export function SettingsNavigation({ activeSection, onSelect, search, onSearchChange, searchInputRef, activeSectionButtonRef }: {
  activeSection: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
  search: string;
  onSearchChange: (value: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  activeSectionButtonRef: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useTranslation();
  const normalizedSearch = search.trim().toLowerCase();
  const visibleSections = normalizedSearch
    ? SETTINGS_SECTIONS.filter((section) =>
        [
          settingsSectionTitle(section, t),
          settingsSectionDescription(section, t),
          settingsGroupLabel(section.group, t)
        ].some((value) => value.toLowerCase().includes(normalizedSearch))
      )
    : SETTINGS_SECTIONS;
  const groups = [...new Set(visibleSections.map((section) => section.group))];

  useEffect(() => {
    const revealActiveSection = () => {
      activeSectionButtonRef.current?.scrollIntoView({ block: "nearest", inline: "start" });
    };
    const frame = window.requestAnimationFrame(revealActiveSection);
    window.addEventListener("resize", revealActiveSection);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", revealActiveSection);
    };
  }, [activeSection, activeSectionButtonRef, normalizedSearch]);

  return (
    <aside className="settings-rail" aria-label={t("settings.sectionsLabel")}>
      <div className="settings-rail-brand">
        <BrandLogo className="settings-brand-logo" alt={t("common.appName")} />
      </div>

      <InputGroup className="settings-search" leading={<Search aria-hidden="true" size={15} />}>
        <Input
          ref={searchInputRef}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t("settings.searchPlaceholder")}
          aria-label={t("settings.searchPlaceholder")}
        />
      </InputGroup>

      <nav className="settings-nav">
        {groups.map((group) => (
          <section key={group}>
            <h3>{settingsGroupLabel(group, t)}</h3>
            {visibleSections.filter((section) => section.group === group).map((section) => (
              <UiButton variant="ghost"
                ref={section.id === activeSection ? activeSectionButtonRef : undefined}
                key={section.id}
                type="button"
                className={section.id === activeSection ? "is-active" : ""}
                aria-current={section.id === activeSection ? "page" : undefined}
                onClick={() => onSelect(section.id)}
              >
                <SettingsSectionIcon id={section.id} />
                <strong>{settingsSectionTitle(section, t)}</strong>
              </UiButton>
            ))}
          </section>
        ))}
        {visibleSections.length === 0 ? (
          <p className="settings-empty-search">{t("settings.searchEmpty")}</p>
        ) : null}
      </nav>

      <div className="settings-rail-footer">
        <ShieldCheck aria-hidden="true" size={15} />
        <span>{t("settings.localProfile")}</span>
      </div>
    </aside>
  );
}
