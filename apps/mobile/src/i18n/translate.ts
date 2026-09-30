import { type Language, translations } from "./translations";

export function interpolate(value: string, vars?: Record<string, string | number>) {
  if (!vars) return value;
  return Object.entries(vars).reduce(
    (acc, [key, replacement]) => acc.replaceAll(`{${key}}`, String(replacement)),
    value,
  );
}

/** Pure lookup used by I18nProvider; importable by tests without SecureStore. */
export function translate(language: Language, key: string, vars?: Record<string, string | number>) {
  return interpolate(translations[language][key] ?? key, vars);
}
