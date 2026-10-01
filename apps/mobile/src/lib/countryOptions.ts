import { COUNTRIES } from "@talentsouq/shared";
import type { Language } from "../i18n/translations";

/**
 * Country picker options keyed by the English name (the stored value, which
 * filters and matching compare) and labelled in the app's language. The list
 * already carries Arabic names; pickers were ignoring them.
 */
export function countryNameOptions(language: Language) {
  return COUNTRIES.map((c) => ({ value: c.en, label: `${c.flag} ${language === "ar" ? c.ar : c.en}` }));
}

/** The display name for a stored English country name, in the app's language. */
export function countryDisplayName(englishName: string | null | undefined, language: Language): string {
  if (!englishName) return "";
  if (language !== "ar") return englishName;
  return COUNTRIES.find((c) => c.en === englishName)?.ar ?? englishName;
}
