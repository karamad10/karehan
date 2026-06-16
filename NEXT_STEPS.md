# Karehan — Next Steps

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
- [ ] **Job alerts** — saved searches + push notification when a matching job
      is posted (notification infra already exists).
- [ ] **Sentry + EAS Update** — crash reporting and OTA fixes before wider
      distribution.
- [ ] **Brand assets** — app icon + splash refresh to match the current theme.

## Design-system ground rules (do not regress)

- All color via semantic tokens in `src/theme/tokens.ts` — never raw hexes.
- One action color (teal); sage = identity/positive; lemon = highlights only.
- Every button is `Button` (variant + optional icon); every icon from the
  `icons` map in `src/ui/Icon.tsx`; blocks via `SectionCard`; empty lists via
  `EmptyState`; roles via `RoleBadge`.
- Light/dark themes keep identical token keys (tested in tokens.test.ts).
