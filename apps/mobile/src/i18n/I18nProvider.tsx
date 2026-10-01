import { createContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { I18nManager } from "react-native";
import * as SecureStore from "expo-secure-store";
import { type Language } from "./translations";
import { interpolate, translate } from "./translate";

type I18nValue = {
  language: Language;
  isRTL: boolean;
  setLanguage: (language: Language) => Promise<void>;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const defaultValue: I18nValue = {
  language: "en",
  isRTL: false,
  setLanguage: async () => {},
  t: (key, vars) => interpolate(key, vars),
};

export const I18nContext = createContext<I18nValue>(defaultValue);

const storageKey = "talentsouq.language";

/**
 * `fallback` shows until the saved language is read, so an Arabic user never
 * sees the first screen in English and then watch it flip to Arabic.
 */
export function I18nProvider({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    I18nManager.allowRTL(true);
    SecureStore.getItemAsync(storageKey)
      .then((stored) => {
        if (stored === "ar" || stored === "en") setLanguageState(stored);
      })
      .catch(() => {
        // Unreadable storage: start in English rather than never start.
      })
      .finally(() => setReady(true));
  }, []);

  const value = useMemo<I18nValue>(() => {
    const isRTL = language === "ar";
    return {
      language,
      isRTL,
      setLanguage: async (nextLanguage) => {
        await SecureStore.setItemAsync(storageKey, nextLanguage);
        setLanguageState(nextLanguage);
      },
      t: (key, vars) => translate(language, key, vars),
    };
  }, [language]);

  return <I18nContext.Provider value={value}>{ready ? children : fallback}</I18nContext.Provider>;
}
