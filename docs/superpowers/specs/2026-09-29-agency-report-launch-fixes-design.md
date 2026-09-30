# Agency report launch fixes — design

**Date:** 2026-09-29
**Source:** WP Scape report RPT-2026-014 (2026-09-27), English translation at
`talentSouq/docs/reports/2026-09-27-wpscape-brand-and-digital-presence-study-en.md`.
**Repos touched:** `karehan` (mobile app, shared package, Supabase, admin) and
`talentSouq` (public website + web workspace, `apps/web`).
**Plans:** `karehan/docs/superpowers/plans/2026-09-29-agency-report-launch-fixes-mobile.md`
and `talentSouq/docs/superpowers/plans/2026-09-29-agency-report-launch-fixes-web.md`.
**Owner actions (not code):** `karehan/TODO-AGENCY-REPORT.md`.

## 1. Intent

Karam asked for the report to be translated and for an extensive plan that
updates both projects according to it, with a separate TODO of the things only
he can do. The plans treat every item in that TODO as already done by him.

Success looks like: every product finding in the report (sections 6, 7, 9 and
the product half of 10) is either fixed in code with a test that pins it, or is
listed in the TODO as an owner action. The teaser campaign starts in December
and the platform launches in early January 2027, so the code work has to land
before the campaign, not before launch.

## 2. What the report found, mapped to work

| # | Finding (report §) | Where it lives today | Resolution |
|---|---|---|---|
| 1 | Arabic UI still shows English: field names, employment type, work mode, "2h ago" (§6) | `talentSouq/apps/web` public pages render raw enum values and demo strings | Web plan tasks 2, 4, 6–9 |
| 2 | Demo companies, jobs and "500+ / 120+" numbers on the public site (§6) | `src/data/{jobs,companies}.ts`, `src/app/page.tsx` | Web plan tasks 4–9: public pages read live data through new RPCs; no numeric claims |
| 3 | No link-preview image (§6) | `src/app/layout.tsx` has no OG image | Web plan task 3 |
| 4 | Site never mentions Syria (§6) | copy in `src/lib/i18n.ts`, pages, footer | Web plan task 4; mobile plan task 9; store copy |
| 5 | `privacy@talentsouq.com` is undeliverable; `talentsouq.com` is for sale (§6) | legal pages in both repos, `AboutScreen`, `links.ts`, admin legal pages | Constants in one place per app, pointing at the owned domain (task 1 web, task 9 mobile); mailbox/MX and domain purchase are owner actions |
| 6 | App not on App Store; store pages need both languages (§6) | `docs/launch/store-listing.md` exists in EN + AR | Owner action; copy revised for Syria and tagline (mobile task 9) |
| 7 | Arabic app leaks: Talent search · Applicant tracking · Message applicant · Submitted · Not selected · Browse jobs · Find roles now · Preferences · Legal, plus employment type and closing dates (§7) | 305 UI strings without an `ar` entry; several call sites compose strings so the table can never match | Mobile plan tasks 1–5, guarded by a coverage test |
| 8 | Work mode shows `on_site` (§7) | `JobCard.tsx`, `job-detail.tsx`, employer `jobs.tsx`, `post-job.tsx` look up `t("on_site")` | Shared bilingual enum labels (mobile task 1–2) |
| 9 | Interview notification says "UTC 19:00" (§7) | trigger `notify_interview_scheduled()` formats in UTC | Migration: store the seeker's timezone, format in it, ship the ISO instant in `data` (mobile task 6) |
| 10 | Seeker sign-up shows the employer tagline (§7) | `sign-up.tsx` subtitle keyed on `accountKind` only | Mobile task 3 |
| 11 | Two taglines: "Find Talent. Build Futures." vs "Opportunity meets ambition" (§7) | `role.tsx` vs web metadata | One tagline everywhere (decision D1); mobile task 3, web task 1 |
| 12 | ~100 MB install; Syria's networks are slow (§7, §9) | unused font packages and `react-native-web` in deps; no R8/resource shrinking | Mobile task 8, measured on a device |
| 13 | Permissions: overlay, microphone, camera (§7) | `expo-image-picker` plugin adds `RECORD_AUDIO` by default; dev-client manifest adds `SYSTEM_ALERT_WINDOW`; push permission is requested at boot with no explanation | Mobile task 7: block the two, explain push before asking |
| 14 | Store id `com.karehan.app` shows the old name (§7) | fixed by Apple/Google; cannot change | Documented as unchangeable (repo rule); no work |
| 15 | "by TRIOVATE" should appear everywhere (§7, §10) | only on the role screen and About | Signature in the auth header, OG image, store copy (mobile task 3, web task 3) |
| 16 | Offer a direct download alongside the stores (§9) | nothing | Web `/download` page fed by env vars; an `apk` EAS profile (web task 11, mobile task 11); hosting is an owner action |
| 17 | Do not require card payment from Syrian employers in phase one (§9) | Free plan already allows 2 active jobs without a card | No code; noted in TODO as a pricing decision |
| 18 | Career pages advertised at `talentsouq.it.com/careers/<slug>` do not exist on the site | `branding.tsx` prints the URL; only the admin app (no domain) has the route | Web task 9 + `public_career_page` RPC (mobile task 10) |

## 3. Decisions and assumptions

Karam is not available during this session, so each decision below is made
now and can be reversed. Where a reversal would change the work, the plan says
what to change.

- **D1 — Tagline.** "Opportunity meets ambition." (already on the live site and
  in its metadata) becomes the product tagline in both apps. The app's
  "Find Talent. Build Futures." goes. Arabic: «الفرصة تلتقي بالطموح.».
  *Reverse by editing `TAGLINE` in `talentSouq/apps/web/src/lib/brand.ts` and
  the role-screen strings in `apps/mobile/app/(auth)/role.tsx`.*
- **D2 — Signature.** "by Triovate" (English), «من Triovate» is not used; the
  brand name stays Latin in Arabic copy, matching the app's existing "by
  TRIOVATE" and «تالنت سوق». The site footer keeps "By Triovate".
- **D3 — Contact address.** All published addresses move to
  `privacy@talentsouq.it.com` (legal), `hello@talentsouq.it.com` (contact),
  `accounts@talentsouq.it.com` (account manager) — the domain the company
  controls. Karam adds MX records for that domain (TODO). If he buys
  `talentsouq.com` first, the constants change once per app.
- **D4 — Public site data.** The public marketing pages (`/`, `/jobs`,
  `/jobs/[id]`, `/companies`, `/careers/[slug]`, sitemap) read live data through
  security-definer RPCs with column whitelists; when the database is
  unreachable or empty they render honest empty states, never demo data. The
  signed-in web workspace (`/seeker/*`, `/employer/*`) stays on its mock data
  layer; it is a separate roadmap item (`docs/PRODUCTION-WEB-ROADMAP.md`) and
  is behind a login the campaign audience will not have.
- **D5 — Region copy.** "the Gulf" becomes "the Gulf and Syria" wherever the
  region is named; the footer city line becomes "Dubai · Riyadh · Doha ·
  Damascus". Syria already exists in the shared country list.
- **D6 — Interview time.** The seeker's device timezone is stored on
  `profiles.timezone` (written on every app session) and the notification body
  is formatted in it, naming the zone. In the app the time is re-rendered from
  the ISO instant carried in `notification.data`, so it is always the device's
  local time. Default zone when unknown: `Asia/Dubai`.
- **D7 — Translation completeness is enforced by a test**, not by a review.
  A source scan in `packages/shared` fails when any UI string has no Arabic
  entry, with an explicit allowlist for brand names and untranslatable
  examples.
- **D8 — App size.** Measure on a device from a preview build first; then
  remove the four unused packages and enable R8 + resource shrinking through
  `expo-build-properties`. If a preview build with shrinking crashes at launch
  or breaks PDF viewing, shrinking is reverted and the removal of packages
  stays.
- **D9 — Permissions.** Block `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW`
  outright; the app never records audio and the overlay permission only exists
  for the developer menu. Camera and photos stay (profile photo). Push
  permission is asked once, after an in-app explanation, and never re-asked
  automatically after "Not now".
- **D10 — Direct download.** The site gets `/download` with store buttons and
  an APK link, all from env vars, invisible until set. A sideloaded APK signed
  with the EAS upload key cannot be upgraded in place by a Play install (Play
  re-signs with its own key); the page says to install from Play when it is
  available in the user's country.

## 4. Architecture

### 4.1 Mobile i18n

- `packages/shared/src/job-labels.ts`: `EMPLOYMENT_TYPE_LABELS`,
  `LOCATION_MODE_LABELS` (English), `employmentTypeLabel()`,
  `locationModeLabel()` tolerant of unknown values. Every enum render site
  calls these, then `t()` on the result. Translation keys are the English
  labels ("Full-time", "On-site", …).
- `apps/mobile/src/i18n/translate.ts`: pure `translate(language, key, vars)`
  extracted from `I18nProvider`, so tests can render Arabic without SecureStore.
- Composite strings become interpolated keys (`"{count} applicants"` style,
  which `interpolate()` already supports). `SectionCard` gains a `count` prop so
  callers stop composing `"Folders · 3"`. `Input` translates `placeholder`.
  `StatusPill` translates before appending the tally. `ErrorFallback` translates
  its props.
- `packages/shared/src/__tests__/i18nCoverage.test.ts` scans `apps/mobile`
  sources the way `uiConsistency.test.ts` does and fails on any UI string with
  no `ar` entry, unless it is in `apps/mobile/src/i18n/untranslatable.ts`.
  Dead keys (the old `"01 · Find — Talent search"` family) are removed.

### 4.2 Supabase

- Migration `<ts>_profile_timezone_and_interview_local_time.sql`: adds
  `profiles.timezone`, rewrites `notify_interview_scheduled()` (see D6).
- Migration `<ts>_public_board.sql`: `private.public_job_card(jobs)` helper,
  `public.public_jobs(...)`, `public.public_companies()`,
  `public.public_career_page(text)`, and `public_job` gains `title_ar`,
  `description_ar`, `company_career_slug` and excludes `is_test_data` rows.
  Everything is `security definer`, `stable`, granted to `anon, authenticated`,
  and returns only whitelisted columns; no table gets an `anon` policy.

RPC contracts (all `returns jsonb`):

```
public_jobs(p_q text, p_category text, p_employment_type text, p_location_mode text,
            p_employer uuid, p_sort text = 'recent', p_limit int = 60, p_offset int = 0)
→ { total: number, items: JobCard[], facets: { categories: [{name, count}],
    employment_types: [{value, count}], location_modes: [{value, count}] } }

JobCard = { id, title, title_ar, category, employment_type, location_mode, location_text,
            salary_min, salary_max, salary_currency, salary_period, is_featured,
            external_apply: boolean, created_at, application_deadline, summary (≤180 chars),
            company_name, company_logo_url, company_industry, company_career_slug|null }

public_companies()
→ [{ name, logo_url, industry, size, hq_location, summary (≤200), career_page_slug|null,
     is_featured_employer, open_roles }]   (employers with ≥1 public job or a published career page)

public_career_page(p_slug text)
→ null | { company: { name, logo_url, cover_image_url, industry, hq_location, size, website,
                      description, career_page_headline, career_page_intro, career_page_slug },
           jobs: JobCard[], stories: Media[], videos: Media[] }
Media = { id, kind, title, body, image_url, video_url, author_name, author_role }
```

Public job = `status = 'active' and hidden_by_admin = false and is_test_data = false
and application_deadline >= current_date`. Search is `ilike` on title, Arabic
title, location and company name with `%`/`_` escaped and the term capped at 80
characters. `p_limit` is clamped to 1..100.

### 4.3 Web

- `src/lib/brand.ts` (origin, emails, tagline EN/AR, signature),
  `src/lib/labels.ts` (bilingual enum/category labels, relative time,
  plural-aware counts, salary label), `src/lib/supabase/public-rpc.ts`
  (one `rpc<T>(name, args)` helper with `next: { revalidate: 300 }` that
  returns `null` on any failure).
- `src/data/public-jobs.ts`, `src/data/public-companies.ts`,
  `src/data/career-page.ts` map RPC JSON to typed objects; `src/data/live-job.ts`
  is folded into `public-jobs.ts`. `src/data/jobs.ts` and `companies.ts` remain
  for the workspace only; no file under `src/app/{page,jobs,companies,careers}`
  or `src/components/public` may import them (checked by a unit test).
- `src/app/opengraph-image.tsx` + `twitter-image.tsx` (ImageResponse, 1200×630,
  brand mark, wordmark, tagline in both scripts, signature), `src/app/icon.svg`.
- `/careers/[slug]` is the public career page; `/companies/:slug` redirects to
  it; `/companies` lists live employers; `/download` lists store and APK links.
- Auth, not-found, app banner and legal chrome get Arabic variants using the
  existing `arabic ? … : …` pattern.

### 4.4 Mobile app packaging

- `app.json`: `microphonePermission: false`, `android.blockedPermissions`.
- `expo-build-properties` (SDK 56 range `~56.0.25`) with
  `enableProguardInReleaseBuilds` and `enableShrinkResourcesInReleaseBuilds`.
- `eas.json`: an `apk` profile (production channel, `buildType: "apk"`,
  internal distribution) for the direct-download link.
- Remove `@expo-google-fonts/{fraunces,hanken-grotesk,poppins}` and
  `react-native-web` (zero imports).

## 5. Error handling

- Web RPC failures (no env, network, non-200) resolve to `null`; pages render
  the empty state and still return 200. `/jobs/[id]` and `/careers/[slug]`
  return 404 only when the RPC answers `null` for that key.
- The interview trigger falls back to `Asia/Dubai` when a stored timezone is
  not a valid IANA name; the app writes the timezone best-effort and never
  blocks sign-in on it.
- The push pre-prompt stores "Not now" in SecureStore; failure to store is
  ignored (the user is simply asked again next session).

## 6. Testing

- Shared: unit tests for job labels; the i18n coverage scan; an `app.json`
  contract test for permissions and plugins.
- Mobile: jest tests render in Arabic through `I18nContext` with the real
  table for JobCard, StatusPill, SeekerDashboard, sign-up and role screens;
  a pure test for the notification body formatter.
- Supabase: integration tests for the new RPCs (visibility rules, whitelist,
  search, facets, career page) and for the interview notification body and
  `data` payload.
- Web: vitest for labels, brand constants, RPC mapping and the "no demo import
  on public pages" rule; Playwright pins for copy, RTL, OG image, icon,
  `/download`, `/careers/*` 404, and data-agnostic search assertions.

## 7. Sequencing

1. Mobile plan tasks 1–9 (no dependency on the web repo).
2. Mobile plan task 10 (RPC migration) — apply to production with the DB-only
   push command before web tasks 5–9 ship, or the site shows empty boards.
3. Web plan tasks 1–4 and 10–11 (independent), then 5–9, then 12.

## 8. Out of scope

- The signed-in web workspace's mock data (D4).
- Triovate's profile, website, LinkedIn, logo work, imagery, campaign
  production — owner and agency work, in the TODO.
- Changing the bundle id / package name (`com.karehan.app` is fixed by the
  stores and by the repo's signing rules).
- Sign in with Apple and store submission steps: already tracked in
  `LAUNCH.md`; referenced from the TODO, not duplicated.
