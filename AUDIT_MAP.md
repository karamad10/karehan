# AUDIT_MAP.md — Phase 0 reconnaissance

Produced before any fixes, per the UX Audit brief. File paths are relative to repo root.

## Stack

| Concern | Finding |
|---|---|
| Monorepo | pnpm workspaces: `apps/mobile` (the app), `apps/admin` (Next.js, deployed on Vercel), `supabase` (DB + edge). |
| Mobile framework | **Expo SDK 56**, React Native 0.85, React 19. Router: **expo-router** (file-based, `apps/mobile/app/`). |
| Language | TypeScript. |
| State / data | **@tanstack/react-query** (server state) + React context (auth, i18n, theme, app settings). No Redux. |
| Forms / validation | **react-hook-form** + `@hookform/resolvers` (zod available). |
| i18n | Home-grown: `src/i18n/` — `translations.ts` (EN + AR key→string dict), `I18nProvider.tsx`, `useI18n()` exposing `t()`, `language`, `isRTL`, `setLanguage`. AR toggled via `LanguageSwitcher`, persisted in SecureStore (`talentsouq.language`). |
| RTL | `I18nManager.allowRTL(true)` but **not** `forceRTL`; direction handled **manually per-row** via `flexDirection: isRTL ? "row-reverse" : "row"`. `Screen.tsx` deliberately does NOT set Yoga `direction`. |
| Shared UI | `src/ui/` — `Input`, `Button`, `Card`, `Avatar`, `PillPicker`, `MultiSelectList`, `FileRow`, `Screen`, `SectionCard`, `EmptyState`, `Icon`, `Text`, etc. **No** dropdown/select, date-picker, phone, or numeric component yet. |
| File upload | `expo-document-picker` (pick) + `react-native-blob-util` present; Supabase Storage. Uploader UI to be located per item 7. |
| Navigation / deep links | expo-router; auth deep links via `expo-linking` + `makeRedirectUri({ scheme: "talentsouq" })` in `src/auth/AuthProvider.tsx`. **No** `associatedDomains` / `assetlinks.json` / Android intent-filters configured. Scheme = `talentsouq`. |
| API client | Supabase JS (`src/lib/supabase.ts`); direct table queries + RLS. |
| Keyboard avoidance | Global in `src/ui/Screen.tsx` (`KeyboardAvoidingView`, `scroll` opt-in). **Android `behavior` is `undefined`** — likely root of items 2 & 15. |
| In-app browser | `expo-web-browser` installed but legal links currently use `Linking.openURL` (external). |
| Deps already present for fixes | `expo-web-browser` (#8), `expo-linking` (#17), `expo-image-picker` (#10), `react-native-blob-util` (#7). **Missing:** a date-picker lib (#4). |

## Per-item anchor points (confirmed so far)

| # | Where it lives | Note |
|---|---|---|
| 9 | `src/applications/useMyApplications.ts:16` (`withdraw`), `app/(seeker)/applications.tsx`, `app/(seeker)/job-detail.tsx` | Handler exists & looks correct → root cause likely UI wiring / RLS. No confirm/loading/error states. |
| 7 | `expo-document-picker` + Supabase Storage; uploader UI TBD | Wire real progress + 4 states. |
| 8 | `app/(seeker)/profile.tsx:157,163`, `app/(employer)/profile.tsx:114,120` | Hardcoded `talentsouq.com/privacy|terms`, opened externally. **Blocked on domain decision.** |
| 17 | `app/(seeker)/job-detail.tsx:52-55` | Uses `Linking.createURL` → raw `talentsouq://` scheme. Needs HTTPS domain + AASA/assetlinks (host on admin/Vercel). **Blocked on domain.** |
| 13 | `src/ui/Input.tsx` (shared), search field in `app/(seeker)/jobs.tsx` | Cursor jump — likely controlled-input/selection reset. Fix at shared component. |
| 2/15 | `src/ui/Screen.tsx` | One global fix (Android behavior). #15 URL field may be in a bottom sheet → verify separately. |
| 1 | Location free-text field (profile/experience) — TBD exact file | Needs `CountrySelect` + ISO storage + migration. |
| 3 | Phone field — TBD | Scope TBD (see open questions). |
| 4 | `src/lib/dateInput.ts`, `app/(seeker)/p-experience.tsx`, `p-education.tsx` | Manual date formatter → replace with month/year picker. |
| 6 | Grade field in `app/(seeker)/p-education.tsx` (TBD) | Needs min/max + server validation. **Blocked on grading-model decision.** |
| 5 | Experience/education list cards `app/(seeker)/p-experience.tsx` etc. | Add inline Edit/Delete. |
| 16 | `src/posts/`, `app/` post-creation screen (TBD) | 4 sub-items; verify backend media-array support first. |
| 14 | Job description render in `app/(seeker)/job-detail.tsx`; jobs schema | **Verify backend localization support before building.** |
| 10 | `src/profile/ProfileHero.tsx`, `app/(seeker)/profile.tsx` | Make avatar tappable → sheet. |
| 12 | Profile tab scroll — `app/(seeker)/profile.tsx` | Reset scroll on tab focus. |
| 18 | `src/ui/SageTabBar.tsx` / tab labels | "Applications" truncation. Scope TBD. |
| 11 | Saved button → `app/(seeker)/saved.tsx` | One-tap route to Saved. |

## Cross-cutting
- No shared validated inputs (`CountrySelect`/`PhoneInput`/`DateInput`/`NumericInput`) → build once, reuse (items 1/3/4/6).
- Server-side validation lives in Supabase (RLS/constraints/edge) — mirror every client constraint there.
