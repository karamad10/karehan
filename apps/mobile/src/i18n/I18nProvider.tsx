import { createContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { I18nManager } from "react-native";
import * as SecureStore from "expo-secure-store";
import { type Language, translations } from "./translations";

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

function interpolate(value: string, vars?: Record<string, string | number>) {
  if (!vars) return value;
  return Object.entries(vars).reduce(
    (acc, [key, replacement]) => acc.replaceAll(`{${key}}`, String(replacement)),
    value,
  );
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    I18nManager.allowRTL(true);
    SecureStore.getItemAsync(storageKey).then((stored) => {
      if (stored === "ar" || stored === "en") setLanguageState(stored);
    });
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
      t: (key, vars) => interpolate(translations[language][key] ?? key, vars),
    };
  }, [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
