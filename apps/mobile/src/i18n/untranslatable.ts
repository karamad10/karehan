/**
 * UI strings that are deliberately the same in every language: brand and
 * product names, and example values a user types as-is. The Arabic coverage
 * test (packages/shared/src/__tests__/i18nCoverage.test.ts) accepts these
 * without a translation, and fails if one stops being used.
 */
export const UNTRANSLATABLE = [
  "TalentAi",
  "Google",
  "GitHub",
  "LinkedIn",
  "TestGorilla",
  // A file format name, shown as-is in every language.
  "PDF",
  // Developer errors: thrown for a programming mistake (a hook outside its
  // provider, a corrupted keychain entry, a cancelled upload that is caught as
  // "cancelled"), never shown to a user.
  "useAuth must be used within AuthProvider",
  "useCandidateFilters must be used within CandidateFiltersProvider",
  "useJobFilters must be used within JobFiltersProvider",
  "Invalid encrypted auth value",
  "Missing auth encryption key",
  "Aborted",
] as const;
