import type { ReactElement, ReactNode } from "react";
import { I18nContext } from "./I18nProvider";
import { translate } from "./translate";
import type { Language } from "./translations";

/** An I18nContext value backed by the real table, without SecureStore. For tests. */
export function i18nValue(language: Language) {
  return {
    language,
    isRTL: language === "ar",
    setLanguage: async () => {},
    t: (key: string, vars?: Record<string, string | number>) => translate(language, key, vars),
  };
}

export function InLanguage({ language, children }: { language: Language; children: ReactNode }) {
  return <I18nContext.Provider value={i18nValue(language)}>{children}</I18nContext.Provider>;
}

export const inArabic = (ui: ReactElement) => <InLanguage language="ar">{ui}</InLanguage>;
