# Codebase cleanup & unison

Living notes on keeping the repo clean, DRY, and fast. Records what's been
unified and the prioritized refactors still worth doing. Every change here must
keep `pnpm -r typecheck`, `pnpm -r lint`, and `pnpm -r test` green.

## Done

### Edge Functions — shared helpers (`supabase/functions/_shared/`)
The AI functions were duplicating CORS headers, the Anthropic call, the Voyage
embed, and Supabase client creation. Extracted into:

- `http.ts` — `corsHeaders`, `jsonResponse()`, `preflight()`
- `supabase.ts` — `adminClient()` (service role), `userIdFromRequest()` (JWT → user id)
- `ai.ts` — `callClaude()` (text + structured output), `embed()` (Voyage voyage-3)

`ai-parse-intent`, `ai-embed-job`, `ai-weekly-match`, and `ai-profile-assist` now
import these. Result: ~4 copies of the embed call, 3 Claude calls, 3 CORS blocks
and the auth boilerplate collapsed to one definition each. Behaviour verified
unchanged via local smoke tests.

> When adding an Edge Function, reach for `_shared` first. Supabase bundles
> `_shared` automatically via the relative `../_shared/*.ts` imports.

### Mobile UI + hooks (2026-08-14)
- **`TabScreen`** (`src/ui/TabScreen.tsx`) — the SafeAreaView+ScrollView+PageTitle
  shell as one component (`title`, `eyebrow`, `notifTo`, `refreshing`/`onRefresh`,
  `gap`, `scrollRef`). Migrated: TalentAi hub, seeker/employer `profile`,
  `applications`, `applicants`, `invites`, `InboxScreen`.
- **`ListRow`** (`src/ui/ListRow.tsx`) — avatar + title + subtitle + trailing +
  footer row (`tone: surface | surface2`). Adopted in the TalentAi matches list
  and `invites`.
- **`qk`** (`src/lib/queryKeys.ts`) — react-query key factory; adopted in the
  profile/match hooks. New hooks should use it; migrate others incrementally.
- **FlatList layout animation** — `jobs`, `find-candidates`, `HomeFeed`, and
  `FollowList` now use `Animated.FlatList` with
  `itemLayoutAnimation={LinearTransition.springify()}` for smooth insert/reorder.
- **`: any` tightening** — 37 → 26. Removed the ones where supabase-js inference
  or a callback param covers it. The remaining 26 are genuinely hard: nested-join
  mapper *function params* (`mapRow(s: any)`, `withCompany(job: any)`), the
  PostgREST filter-builder (`applyJobFilters(q: any): any`), and `catch (e: any)`.
  Typing those needs per-query row/join interfaces — do per file when touched.

### Perf + dedup + test infra (2026-08-14, round 2)
- **`src/jobs/jobRow.ts`** — shared `mapCompany` / `mapSkillNames` / `withCompany`
  normalizers; `useJobFeed`, `useBookmarks`, `useRecommendedJobFeed` now use them
  (also removed 3 `any`s).
- **List cards memoized** — `JobCard` and `ListRow` wrapped in `React.memo`.
- **Jest reanimated mock** — the motion pass added `react-native-reanimated` to
  `Button` (used everywhere), which broke every test that renders a button —
  worklets have no native runtime under jest. Added a self-contained inline mock
  in `jest.setup.ts` (hooks + chainable layout/entry builders + `Animated.*`).
- **`TabScreen` out of the `ui` barrel** — it pulls `expo-router` via
  `NotificationBellButton`, and that broke any test importing the barrel. It's a
  screen composite, not a primitive, so screens import it from
  `src/ui/TabScreen` directly; the barrel stays navigation-free.
- Result: **all 22 mobile suites / 58 tests pass** (was red).

> **Setup wizards (`profile-setup`, `company-setup`) intentionally NOT migrated
> to `TabScreen`** — bespoke multi-step layout (`Display` header, step progress,
> `KeyboardFormScrollView`), no notification bell. TabScreen doesn't fit.

## Backlog (remaining)

Each is safe on its own with the standard verify loop
(`typecheck` + `lint` + `test`).

- **Extend `ListRow`** to `find-candidates` and other hand-rolled rows.
- **List handler stability** — for `React.memo` on the cards to fully pay off,
  give the FlatList `renderItem`/`keyExtractor` and the per-row handlers stable
  identities (`useCallback`; stabilize `useBookmarks.toggle`). Verify on device.
- **Finish `: any`** — define small per-hook row/join interfaces for the nested
  selects in `useSeekerDirectory`, `useRecommendedJobFeed`, `useMyInvites`,
  `usePosts`, `NotificationCentre`.
- **Adopt `qk`** across the remaining react-query hooks.

## Motion toolkit
`src/ui/Motion.tsx` (`Appear`, `PRESS_SPRING`) is the home for shared animation
primitives — prefer extending it over per-screen animation code. `Button` and
`SageTabBar` already consume it.
