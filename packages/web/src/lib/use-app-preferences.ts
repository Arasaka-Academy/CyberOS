/**
 * [INPUT]: 当前语言和预览大小偏好变更。
 * [OUTPUT]: 偏好状态、持久化和语言切换动作。
 * [POS]: 应用级用户偏好边界，保持现有 localStorage 键和取值约束。
 * [PROTOCOL]: Update this header, then check AGENTS.md
 */
import { useCallback, useState } from "react";
import {
  readStoredLanguagePreference,
  resolveBrowserLocale,
  writeStoredLanguagePreference,
  type LanguagePreference
} from "../i18n/locale.js";
import { i18n } from "../i18n/index.js";
import {
  clampPreviewFileSizeLimitBytes,
  readStoredPreviewFileSizeLimitBytes,
  writeStoredPreviewFileSizeLimitBytes
} from "./preview-settings.js";

export function useAppPreferences() {
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>(() => readStoredLanguagePreference());
  const [previewFileSizeLimitBytes, setPreviewFileSizeLimitBytes] = useState(() => readStoredPreviewFileSizeLimitBytes());

  const changeLanguagePreference = useCallback((preference: LanguagePreference) => {
    writeStoredLanguagePreference(preference);
    setLanguagePreference(preference);
    void i18n.changeLanguage(preference === "system" ? resolveBrowserLocale() : preference);
  }, []);

  const changePreviewFileSizeLimit = useCallback((bytes: number) => {
    const nextLimit = clampPreviewFileSizeLimitBytes(bytes);
    writeStoredPreviewFileSizeLimitBytes(nextLimit);
    setPreviewFileSizeLimitBytes(nextLimit);
  }, []);

  return {
    languagePreference,
    previewFileSizeLimitBytes,
    changeLanguagePreference,
    changePreviewFileSizeLimit
  };
}
