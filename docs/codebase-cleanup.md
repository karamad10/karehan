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


## Engineering follow-ups (moved from NEXT_STEPS.md, 30 Sep 2026)

- **`candidate_ranking` is priced but has no generator.** It is listed in
  `AI_FEATURES`/`AI_FEATURE_COST` at 5 credits, but `ai-recruiter-assist`
  deliberately omits it — ranking is the TalentAi matching pipeline
  (`ai-run-match`), reached from "Ask AI". The edge function rejects unknown
  actions *before* charging, so nothing is billed for nothing today. Either drop
  it from the cost table with a comment pointing at `ai-run-match`, or build a
  real list-level ranking generator. Leaving it as-is invites the next engineer
  to copy the working `AiAssistCard` pattern and ship a 400.
- **Opening the candidate directory spends a CV-search credit.** The default
  unfiltered browse is a search, and it is charged on mount (React Query's 60s
  `staleTime` stops it repeating within a minute). If that proves too eager in
  real use, the fix is to hold the first search until the user actually applies a
  filter or presses search — not to make the charge client-side, which would make
  the limit advisory.
- **`cv_summary` meters nothing.** The allowance exists on all three tiers but
  there is no distinct "CV summary" surface to charge from yet.
- **Auto-send acknowledgements are not wired to a trigger.** The AI Response
  Manager's `auto_send` mode is stored and respected by the settings UI, but
  nothing yet fires an acknowledgement automatically when an application lands —
  `suggest_reply` (always a draft) is the path that is live. Wiring it needs a
  decision about retries and duplicate sends.
- **Proration is not previewed before a mid-term upgrade.** Stripe is told to
  prorate, and the confirm dialog says so in words, but the user is not shown the
  amount. `invoices.createPreview` would give it; it was left out rather than
  guessed at against an untested API version.
- **Cursor pagination** on the feeds once data grows (currently `FlatList` +
  windowing, which is fine at this size).
- **Server-side unread state** for messages, so unread counts sync across
  devices (today they live in SecureStore, per-device).
- **Integrations** in Account Settings stays disabled until there is a provider
  to integrate.
- **Premium modules** (Executive Search, Emiratization Hub, Salary Benchmarking)
  are correctly built as locked + upsell. Premium now exists, and they stay
  locked anyway: none of the three is implemented, and the bundle spec's Premium
  package does not include them. Unlock them in `MODULE_TIERS` when one is
  actually built.
