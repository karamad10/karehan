# Your TODO — agency report (RPT-2026-014)

Things only you can do. The code side of both plans is done (see "Status" at the end).
Plans: `docs/superpowers/plans/2026-09-29-agency-report-launch-fixes-mobile.md` and
`../TalentSouq-ui/docs/superpowers/plans/2026-09-29-agency-report-launch-fixes-web.md`.
Spec: `docs/superpowers/specs/2026-09-29-agency-report-launch-fixes-design.md`.

## Deploy, in this order (new)
1. [x] ~~Push the three new migrations to production~~ — done 30 Sep (`20260930134427`,
   `20260930141608_public_board`, `20260930181117_employer_private_columns` are live; the public
   board answers anonymous calls on production).
1b. [ ] **Push the two review migrations** (Karam approved 30 Sep; my push was blocked by a
   permission check, so run it yourself):
   `pnpm dlx supabase@2.116.0 db push --linked --include-all --yes --skip-vault`
   - `20260930190000_lock_ai_match_functions` — anyone, even signed out, could call
     `ai_match_candidates_for_employer` (matched seekers' names and headlines for any employer id)
     and `invoke_ai_weekly_match` (starts the paid AI run). Only edge functions and cron use them.
   - `20260930200000_purge_test_data` — the function behind the admin "Test data" page.
   Then deploy the admin app so the page exists.
1c. [ ] **On go-live day, clear all test data** (decision 30 Sep: everything goes, Rasm Studio
   included; nothing is hidden before then). Admin → **Test data**: paste the test emails and
   "Mark as test" (or mark per row on Users; marked accounts leave the public site at once), check
   the "Live jobs on unmarked accounts" list is only real jobs, type DELETE, "Delete all test data".
   It deletes marked accounts with their jobs, applications, messages and files; never admins.
   Today's test accounts on production: `employer.demo@talentsouq.it.com` (Rasm Studio),
   `k@kk.co`, `x@x.com`, `karam.madrid.7@gmail.com`, `karam.madrid.8@gmail.com`,
   `karam.madrid.9@gmail.com`, `sherehan.salloum99@gmail.com` — check none of these is an account
   you still need (an admin account is skipped automatically).
1d. [ ] Supabase → Authentication → turn on **leaked password protection** (security advisor warning).
2. [ ] **Ship the app and deploy the admin app right after** — both read the company's own contact
   details through the new RPC, and the admin `/careers/[slug]` through `public_career_page`.
   Until the new app build is out, the old build's company profile/contact screens show empty
   contact fields for the owner (the data is untouched; the new build reads it). If you want zero
   gap, release the app build first and push the migrations when it is live.
3. [ ] **Deploy the website** (`feat/updates`). Before the migration it shows honest empty states;
   after it, the live board.
4. [ ] Merge both branches when you are happy (`karehan: feat/major-fixes`,
   `TalentSouq-ui: feat/updates`). Both are on GitHub; the newest review commits are local only.
5. [x] ~~Preview sign-in~~ — fixed 30 Sep: `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` now also
   apply to Vercel Preview (the `NEXT_PUBLIC_SUPABASE_*` values there are unusable — delete or
   fix them when convenient). For Google/Apple sign-in on previews, add
   `https://*-karamad10s-projects.vercel.app/**` to Supabase Auth redirect URLs.

## Decisions to confirm (spec §3)
- [ ] Tagline "Opportunity meets ambition." / «الفرصة تلتقي بالطموح.», signature "by Triovate",
  region "the Gulf and Syria", contact addresses on `talentsouq.it.com`.

## Domain and email (report §6)
- [ ] Decide whether to buy **talentsouq.com** (listed with Afternic). If you buy it, the constants
  move in one place per app: `apps/mobile/src/lib/links.ts`, `TalentSouq-ui/apps/web/src/lib/brand.ts`.
- [ ] Add **MX records** for `talentsouq.it.com` and create `privacy@`, `hello@`, `accounts@`.
  Send a test mail to each. Every published address already points there.

## Data (report §6)
- [ ] The seed data expired on 30 Sep. Confirm it is gone on production:
  `select count(*) filter (where is_test_data) from public.profiles;` and the same on `jobs`
  (both should be 0). The public board also hides test data and test-data employers regardless.
- [ ] Delete `employer-001@talentsouq.test` and check the 9 unflagged jobs listed in `LAUNCH.md` §3.
- [ ] Line up **real launch-partner employers and first real jobs** before the December teaser.
  With fewer than 20 live roles the home page shows claims instead of counts, by design.

## Builds and device checks
- [ ] **Preview build** (`cd apps/mobile && pnpm dlx eas-cli build --platform android --profile preview`)
  and walk `docs/launch/app-size.md` → "Verify on a preview build": open a PDF CV, upload a
  photo (camera and gallery), upload a CV, receive a push, check permissions, record the size.
  If launch or PDFs break, turn off the two R8 flags in `app.json` (the doc says how).
- [ ] Manifest check: no `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `USE_BIOMETRIC` in the AAB.
- [ ] Walk the app **in Arabic** on a real phone: role → sign-up (seeker and employer) → jobs → job
  detail → applications → employer home → billing → notifications. Only brand names and
  user-entered data should be Latin.
- [ ] Optional, needs the device test: `READ/WRITE_EXTERNAL_STORAGE` are still declared by libraries;
  if photo and CV uploads work on Android 12 or older without them, add them to `blockedPermissions`.
- [ ] After the preview is good: `pnpm dlx eas-cli build --platform android --profile apk`, host the
  APK (https), set `NEXT_PUBLIC_ANDROID_APK_URL` (and optionally `NEXT_PUBLIC_ANDROID_APK_SIZE_MB`)
  in Vercel, redeploy the site.
- [ ] Set `NEXT_PUBLIC_IOS_APP_URL` / `NEXT_PUBLIC_ANDROID_APP_URL` in Vercel once the store pages
  are public (`/download` and the phone banner appear only then).
- [ ] `npx expo-doctor` reports 3 checks that failed **before** this work too (package versions vs
  SDK 56, Hermes regressions notice, overridden dependencies). Worth an `npx expo install --check`.

## Stores (report §6, §7)
- [ ] Publish on the **Apple App Store** (the app is only on TestFlight). Sign in with Apple is still
  open — see `LAUNCH.md` §12.
- [ ] Complete both store pages in **English and Arabic** with screenshots; copy is ready in
  `docs/launch/store-listing.md` (Syria, "by Triovate", real plan names, owned URLs, limits checked).
- [ ] Paste the Play app-signing SHA-256 into `TalentSouq-ui/apps/web/public/.well-known/assetlinks.json`
  (still a placeholder).
- [ ] Accept that `com.karehan.app` stays forever; it cannot be changed after release.

## Legal
- [ ] Get an approved **Arabic translation** of the privacy policy and terms (the site shows the English
  body with an Arabic note until then).
- [ ] Have a lawyer check the legal text now that Syria is a target market. Note:
  `docs/legal/privacy-policy.md` still contains template text from another platform (India's IT Act,
  `trust.talentsouq.com`) — not published, but do not publish it as it stands.

## Pricing (report §9)
- [ ] Decide how Syrian employers pay in phase one. The Free plan (2 active jobs, no card) already works.

## Triovate brand work (report §3–5, outside both repos)
- [ ] Positioning session with WP Scape (October): one description of Triovate.
- [ ] Logo refinement, Arabic typeface, short identity guide, new imagery.
- [ ] Company profile: fix `www.traiovate.ae`, fix the two headings, add legal/marketing/tech pages,
  client logos, Talent Souq page, Arabic version.
- [ ] triovate.ae: fix the SEO title/description (Avada template text, "HRB HUB"), add Arabic, redirect
  "Vacancies" and "CV & Profile Lab" to talentsouq.it.com.
- [ ] LinkedIn: short vanity URL; use it to announce Talent Souq to its followers.

## Campaign "The Dot" (report §10)
- [ ] Instagram + LinkedIn identity ready by **15 Nov**; campaign plan late Nov.
- [ ] Teaser Dec (mystery → reveal + waiting list mid-Dec → countdown), launch early **Jan 2027**.
- [ ] Waiting-list tool: choose one (a form is enough); tell me if you want it built into the site.
- [ ] Channels: LinkedIn for employers; Instagram, Facebook, TikTok for seekers; Telegram and WhatsApp
  in Syria. Keep assets light for slow networks. Every shared link now carries a preview image.

## Follow-ups not in the plans
- [ ] Push notifications are still sent in English (in-app titles and the interview time are now
  localised). Arabic pushes need a per-user language column — small follow-up, ask if wanted.
- [ ] The signed-in web workspace still runs on demo data (separate roadmap item).

## Status (2026-09-30)
- Mobile / shared / Supabase: tasks 1–12 done on `feat/major-fixes`. Arabic coverage enforced by
  `packages/shared/src/__tests__/i18nCoverage.test.ts`; app config pinned by `appConfigContract.test.ts`.
- Website: tasks 1–12 done on `feat/updates`. Live public board, preview image, `/careers/[slug]`,
  `/download`, Arabic across public pages (Playwright sweep).
