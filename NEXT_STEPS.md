# TalentSouq — Next Steps

Refinement roadmap for the mobile app, ordered by perceived-quality-per-hour.
(Tier 1 started 2026-06-12.)

## Tier 1 — Perceived quality (done 2026-06-12)

- [x] **Skeleton loaders** — replace all bare "Loading…" texts (16 sites) with
      shimmering placeholder cards (`Skeleton` / `SkeletonCard` in `src/ui`).
- [x] **Pull-to-refresh** — `RefreshControl` wired to react-query `refetch` on
      every feed: Home, Jobs, Applications, Messages, Notifications, employer
      My Jobs / Applicants, Saved.
- [x] **Micro-interactions** — press-scale on cards and buttons, haptic taps
      (expo-haptics) on key actions: post, apply, bookmark, send.
- [x] **Image polish** — `expo-image` for post images and avatars: disk cache,
      fade-in transition, placeholder while loading.
- [x] **Arabic catch-up** — add AR translations for every string introduced in
      the redesign (empty states, titles, buttons, theme switcher) and an RTL
      pass over the new rows (PostCard, NewsCard, composer).

## Tier 2 — UX depth

- [x] **Live messages** (done 2026-06-16) — realtime subscription
      (`useMessagesRealtime`), optimistic send, unread tab badge
      (`useUnreadMessageCount`, client-side reads in SecureStore).
      ⚠ Requires applying `supabase/migrations/20260616090000_messages_realtime.sql`
      to publish the messages tables to `supabase_realtime`. Until then the open
      conversation stays live via a 10s refetch and inbox via pull-to-refresh.
      Follow-up: move unread state server-side for cross-device sync.
- [x] **List virtualization** (done 2026-06-16) — Home and Jobs feeds moved to
      `FlatList` (header element keeps the composer/search TextInput focus;
      skeleton/error/empty via `ListEmptyComponent`). Pagination still TODO when
      data grows.
- [x] **Inline error states** (done 2026-06-16) — `ErrorState` (icon + message +
      "Try again") wired into Home, Jobs, Applications, Inbox, Notifications,
      Saved, employer My Jobs / Applicants / job-applicants.
- [x] **Job detail upgrade** (done 2026-06-16) — sticky Apply/Withdraw bar with
      salary, native Share via `Linking.createURL` deep link, "Similar jobs"
      section (same-category `useJobFeed`).
- [x] **Onboarding polish** (done 2026-06-16) — role picker is two illustrated
      selectable `Card`s (tinted icon + title + description).

Tier 2 complete. Remaining Tier 2 stretch: cursor pagination on feeds when data
grows; server-side unread state for cross-device sync.

## Tier 3 — Trust & growth

- [x] **Employer pipeline** (done 2026-06-16) — applicant filter chips (by status,
      with counts) + newest/oldest sort on the job-applicants list; private note
      per applicant (`useApplicantNote` + editor in applicant.tsx).
      ⚠ Notes require applying `supabase/migrations/20260616093000_applicant_notes.sql`
      (table + RLS). Before it's applied the editor loads empty and saving errors.
- [x] **Job alerts** (done 2026-06-16) — `job_alerts` preference column added to
      `notification_preferences`; `notify_job_alerts` trigger respects it; toggle
      enabled in NotificationSettings ("Job match alerts" row, sub "When a new job
      matches one of your saved searches").
      ⚠ Requires applying `supabase/migrations/20260616095000_job_alerts_pref.sql`.
- [x] **Sentry + EAS Update** (done 2026-06-16) — `@sentry/react-native ~6.15.0`
      + `expo-updates ~56.0.2` added; Sentry plugin wired in `app.json`; init in
      `app/_layout.tsx` (disabled in dev, 20 % traces sample rate); EAS Update
      URL + `runtimeVersion` policy in `app.json`; build channels
      (`development` / `preview` / `production`) in `eas.json`.
      ⚠ Before production build: add `SENTRY_DSN` secret in EAS (`eas secret:create
      --name SENTRY_DSN --value <dsn>`) and run `pnpm install` in `apps/mobile`.
- [x] **Brand assets** (done 2026-06-16) — adaptive icon `backgroundColor` updated
      to dusk-purple `#4A4466`; Android notification tint updated to teal `#35768A`
      (was old emerald `#146C5A`). Icon + splash artwork still needs final design
      pass before store submission.

## Launch readiness — Android first

- [x] **Fix Expo Doctor warning** (done 2026-06-16) — `@expo/metro-runtime ~56.0.15`
      pinned in `apps/mobile/package.json`. Run `pnpm install` then
      `pnpm dlx expo-doctor` to confirm clean.
- [ ] **Production Android build** — after `pnpm install` and `SENTRY_DSN` secret:
      `cd apps/mobile && pnpm dlx eas-cli build --platform android --profile production --wait`
      then download the `.aab`. *(manual)*
- [ ] **Google Play service account** — add the uncommitted
      `apps/mobile/google-play-service-account.json` only if using
      `eas submit`; manual Play Console upload does not need it. *(manual)*
- [x] **Legal links** (done 2026-06-16) — "Legal" SectionCard added to both seeker
      and employer Profile screens; taps open `https://talentsouq.com/privacy` and
      `https://talentsouq.com/terms` via `Linking.openURL`. AR translations added.
      ⚠ Docs still need `[BRACKETED]` placeholders filled + lawyer review before
      publishing. Update the two URLs once the docs are hosted.
- [ ] **Play Console content** — app access/demo accounts, Data safety,
      content rating, target audience, privacy policy URL, screenshots, and
      1024x500 feature graphic. *(manual — use `docs/launch/` for store copy)*
- [ ] **Real-device UAT** — verify auth, password reset deep link, seeker flow,
      employer flow, push, Stripe checkout, messages, and account deletion on a
      development or preview build. *(manual)*

## Design-system ground rules (do not regress)

- All color via semantic tokens in `src/theme/tokens.ts` — never raw hexes.
- One action color (teal); sage = identity/positive; lemon = highlights only.
- Every button is `Button` (variant + optional icon); every icon from the
  `icons` map in `src/ui/Icon.tsx`; blocks via `SectionCard`; empty lists via
  `EmptyState`; roles via `RoleBadge`.
- Light/dark themes keep identical token keys (tested in tokens.test.ts).
