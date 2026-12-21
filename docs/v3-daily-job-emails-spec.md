# v3 — Daily job match emails: build spec

**Source:** `docs/requirements/` (Requirement Upgrade v3, 8 Dec 2026) and the developer response sent back.
**Status:** every decision below is made. Build straight from this. If the team answers the response
document differently, each decision is one setting or one string to change.
**Checked against production on 8 Dec 2026.** Numbers quoted are real.

---

## 0. Final decisions

**Revised 17 Dec 2026 (Sherehan's review, Notion task "The current version is not approved for production").**
Where these differ from the table below, these win:
- Subject: "{First name}, N new jobs match your profile" (§4.2 replaced; `subjectFor`).
- Unsubscribe only in the footer; the first email's intro line no longer carries a link (#2).
- Every card: company, location, salary with its frequency ("/ month"), employment type, experience, "Posted N days ago" (#18, #20), and a button: **Easy Apply** (solid) or **View job** (outline), both opening the job (the app when installed, via the `/jobs/*` app links).
- Logos keep their shape: measured at send time and fitted inside the box (no cropping).
- Job titles in one capitalisation style (`tidyTitle`).
- Always: an "Explore more jobs" button and a "Better profile. Better matches." box with "Update my profile"; the completeness percentage shows when under 70 (#12).
- Footer: official App Store / Google Play badges, notification preferences, unsubscribe, privacy policy, support email, address, copyright.

| # | Topic | Decision |
|---|---|---|
| 1 | Who receives it | Candidates whose profile has a **job title (headline) or at least 3 skills**. |
| 2 | Default | **On** for every candidate, existing and new. Unsubscribe in every email; one line added to the privacy policy (§8). *Team, 8 Dec:* the **first** email opens with "You're receiving job matches based on your TalentSouq profile. Turn them off"; sign-up shows a "Send me daily job matches by email" switch, on by default (migration 20261209120000). |
| 3 | Default frequency | **Daily**. Nothing is sent on days with no new matches. |
| 4 | Weekly | **Monday**, same send time. |
| 5 | Send time | **07:00 UAE time for everyone** (cron `0 3 * * *` UTC). |
| 6 | Preferred locations | **Countries (required to use the feature well) plus optional cities.** |
| 7 | Country list | UAE, Saudi Arabia, Qatar, Kuwait, Bahrain, Oman, Syria, plus **Anywhere**. Use ISO codes from `packages/shared/src/countries.ts`. *Team:* admin-editable → setting `job_match_countries` (Admin → Overview → Job alert emails). |
| 8 | No preferences set | Match jobs in the candidate's **home country** (`country_code` / `location`) **plus remote jobs**. *Team:* plus **all six GCC countries** when "willing to relocate" is on. |
| 9 | Remote jobs | Always eligible. |
| 10 | Minimum match | Score **≥ 60** and relevance **known and ≥ `RELEVANT_MIN` (0.2)**. Setting `job_match_min_score`. |
| 11 | Exclusions | Jobs the candidate **applied to or saved**; their own jobs; test/demo jobs; hidden jobs; jobs past their deadline. |
| 12 | Profile nudge | One line at the bottom when `completeness_pct < 70`. |
| 13 | Language | **`profiles.language`** (new column, §1). Arabic gets Arabic wording and RTL layout. Job titles use `title_ar` for Arabic readers when present, otherwise the title as posted. |
| 14 | Sender | `TalentSouq <jobs@talentsouq.it.com>` (the domain is verified in Resend; no new setup). |
| 15 | Reply-to | `support@talentsouq.it.com`. |
| 16 | Subject | See §4.2. |
| 17 | No name | "Hi there". |
| 18 | Salary | Shown when the job publishes one (same formatter as the website). |
| 19 | No experience range | Line left out. |
| 20 | Posting age | Today, 1d … 6d; from 7 days, the date ("15 Nov"; Arabic "15 نوفمبر", Latin digits like the app). UAE time zone. |
| 21 | External-apply jobs | No badge. Easy Apply = `apply_url is null` (`packages/shared/src/job-badges.ts`). |
| 22 | Store links | `https://talentsouq.it.com/download` until both stores are public, then the real store URLs (one setting each). |
| 23 | Footer address | Triovate Management Consultancies L.L.C · Office 08, Sheikh Shuaib R-190SH, Bur Dubai, Dubai, UAE (from the trade licence, as in `docs/legal`). |
| 24 | Design | Ours, matching the app's Refresh look. Approval = one test email to the team. |
| 25 | Who can mark confidential | Jobs posted **for a client company** (`client_company_id` set). Clients are managed in the admin agency workspace (`/employer/companies`); jobs are posted in the app (`(employer)/post-job.tsx`), which gets a client picker (§3). |
| 26 | Wording | EN "Client of {Agency}"; AR "عميل لدى {Agency}". |
| 27 | Where | **Everywhere**: email, app, website, job page. |
| 28 | Logo on confidential jobs | The agency's logo. |
| 29 | Unsubscribe scope | Job-match emails only. Account emails (password reset, application updates, invites) always arrive. |
| 30 | Where to change it | App → Notification settings. The unsubscribe link needs no login. |
| 31 | Unsubscribe flow | One click unsubscribes immediately. The confirmation page offers "Switch to weekly instead" and "Turn back on". |
| 32 | Reporting | A "Job alert emails" card in the admin dashboard, by week. |
| 33 | Open tracking | **On** in Resend. **Click tracking stays off** (it routes links through Resend and can stop them opening in the app); clicks are counted by us (§6). |
| 34 | Existing alerts | App push alerts for saved searches and the weekly AI match push are **unchanged**. |
| 35 | Employers | Nothing new in v3. |
| 36 | Kill switch | Setting `job_match_email_enabled`, **off until the test email is approved**. *Team:* approvers **Karam and Sherehan**; launch first week of January 2027. |

---

## 1. Database (one migration)

```sql
-- Language the app is used in, so server-sent email can match it.
alter table public.profiles add column if not exists language text not null default 'en'
  check (language in ('en','ar'));

-- Where the candidate wants to work.
alter table public.job_seeker_profiles
  add column if not exists preferred_countries text[] not null default '{}',  -- ISO-2, or '{*}' for Anywhere
  add column if not exists preferred_cities    text[] not null default '{}';

-- Confidential postings for a client.
alter table public.jobs add column if not exists is_confidential boolean not null default false;
alter table public.jobs add constraint jobs_confidential_needs_client
  check (not is_confidential or client_company_id is not null);

-- Email preferences, one row per user (created lazily; absent row = defaults).
create table public.email_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  job_match_email boolean not null default true,
  job_match_frequency text not null default 'daily' check (job_match_frequency in ('daily','weekly')),
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  unsubscribed_at timestamptz,
  updated_at timestamptz not null default now()
);
-- RLS: a user selects/updates only their own row. Token use goes through
-- security-definer RPCs (§5), never direct table access.

-- One row per email sent (the "run"), and one per job in it (each job once, ever).
create table public.job_match_email_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  run_date date not null,                 -- UAE date; unique with user_id = no double sends
  frequency text not null,
  job_count int not null,
  resend_id text,
  opened_at timestamptz,                  -- from the Resend webhook (§6)
  first_click_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, run_date)
);
create table public.job_match_email_jobs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  send_id uuid not null references public.job_match_email_sends(id) on delete cascade,
  clicked_at timestamptz,
  primary key (user_id, job_id)
);

-- Where an application came from.
alter table public.applications add column if not exists source text;  -- 'email' | null

-- Settings (app_settings, read by _shared/settings.ts):
--   job_match_email_enabled = false, job_match_min_score = 60, job_match_max_jobs = 10,
--   ios_store_url = null, android_store_url = null   (null → /download)
```

Then:
- Regenerate `packages/shared/src/database.types.ts` (`supabase gen types typescript --linked`).
- Schedule `invoke_job_match_email()` with `cron.schedule('job-match-email', '0 3 * * *', …)`, following the pattern of `invoke_ai_weekly_match` in `20260812122000_ai_match_ranking.sql`.

---

## 2. Matching (edge function `job-match-email`)

The function runs daily at 03:00 UTC. Weekly users are only processed on Mondays (UAE date). It does nothing when `job_match_email_enabled` is false. **Test mode:** a POST body `{ "onlyUserIds": [...] }` processes just those users. Use it for test sends.

For each eligible candidate:
1. **Eligible:**
   - role is seeker, not demo or test, status active;
   - the email preference is on (or there's no row), and the frequency is due today;
   - the profile has a headline or at least 3 skills;
   - there's no row in `job_match_email_sends` for today's UAE date.
2. **Candidate jobs:**
   - status active, not hidden, not test data, deadline not passed, created in the last 30 days;
   - not already in `job_match_email_jobs` for this user;
   - not applied to (`applications`) or saved (`job_bookmarks`) by this user.
3. **Location filter:**
   - The job's country comes from `location_text`, using the same parser as `formatCityCountry`. Also accept the country names in `countries.ts`.
   - Keep the job if it is remote, or the candidate chose Anywhere, or the job's country is in their preferred countries.
   - With no preferences set, match the home country.
   - Cities only rank results higher. They never exclude a job.
4. **Score:**
   - Use `scoreMatch(candidate, job, { perspective: "seeker", weights })` from `_shared/match-score.ts`, the same engine as CV Match.
   - Candidate inputs: headline as title, skills from `job_seeker_skills` + `skills`, `total_experience_years`, location, visa, desired salary.
   - Keep a job only if `score ≥ job_match_min_score` and `relevance !== null && relevance ≥ RELEVANT_MIN`.
5. **Pick:** sort by score, then newest. Take the first `job_match_max_jobs` (10). If none, **send nothing**.
6. **Record, then send:**
   - insert the `job_match_email_sends` row (the unique key stops double sends if the job runs twice);
   - insert the job rows;
   - send through Resend;
   - store `resend_id`.

   If the send fails, delete that run's rows so tomorrow can retry.
7. **Throughput:** Resend allows 10 requests per second. Send one at a time with a 120 ms gap. 30 candidates take seconds, and 10,000 take about 20 minutes, which is within the edge function limit if sent in chunks of 500 users per invocation (the cron fans out by offset).

Unit-test the pure parts in `packages/shared`:
- eligibility;
- the location filter;
- the subject builder;
- the age label;
- choosing the confidential label.

---

## 3. App and website changes

**App (all JavaScript, so an OTA update is enough):**
- **Language sync:** `I18nProvider.setLanguage` also writes `profiles.language`. On sign-in, write the stored language once, so existing users are covered when they next open the app.
- **Notification settings (seeker):**
  - a "Job match emails" switch;
  - Daily / Weekly (a `SegmentedControl`);
  - both write to `email_preferences` with an upsert.
- **Profile → Job preferences:**
  - a "Preferred countries" multi-select (`ChoiceRow`/chips, from `countries.ts`, with "Anywhere");
  - optional "Preferred cities";
  - not added to the completeness score (as built): it would change every existing profile's percentage and the nudge threshold. Revisit with the next completeness change.
- **Confidential:** wherever a company name and logo show for a job (job cards, job detail, saved jobs, applications), use `jobCompanyLabel(job)` from `packages/shared`:
  - confidential → "Client of {agency}" with the agency's logo;
  - otherwise unchanged.
- **Apply source:** when a job screen was opened from an email link (`?src=email` on the deep link), the application is saved with `source = 'email'`.

**App, post-job form (`(employer)/post-job.tsx`):**
- a "Posting for" picker: our company, or one of the organisation's active `client_companies`. It is shown only when the organisation has clients. Today no job uses `client_company_id`, and the app has no picker;
- a "Keep the client confidential" checkbox, shown only when a client is chosen. It saves `is_confidential`.

**Admin app:**
- in the dashboard, a "Job alert emails" card by week: emails sent, opened, clicked, and applications with `source = 'email'`;
- settings for the five `app_settings` keys.

**Website (TalentSouq-ui):**
- `jobCompanyLabel` on job cards and the job page;
- the unsubscribe and preferences page (§5).

---

## 4. The email

### 4.1 Layout
- Table-based HTML, 600 px wide, inline styles. Arial/Helvetica, because Gmail and iOS Mail don't load web fonts.
- Colours: paper `#F3F3F1`, white cards, forest `#0F3D35`, orange `#EA7C20`, muted `#46605A`.
- **Header:** the logo PNG (host `TalentSouq-logo.png` from the Desktop export at `talentsouq.it.com/brand/email-logo.png`, shown 180 px wide), plus "App Store" and "Google Play" text links (§0 #22).
- **Greeting:** "Hi {first name}, here are job opportunities for you" or "Hi there, …".
- **Job card**, one per job:
  - logo 40 px, or an initial tile like the website;
  - title as a link;
  - company, or "Client of {Agency}";
  - experience range ("3–6 years"), left out when missing;
  - "City, Country" via `formatCityCountry`, plus "· Remote" when remote;
  - salary, when shown;
  - posting age;
  - an "Easy Apply" badge (pale orange `#FCE8D6`, text `#8A4508`).
- When the list was cut at 10: a "See all your matches" button linking to `https://talentsouq.it.com/jobs?src=email`.
- The nudge line (§0 #12).
- **Footer:**
  - why they get this email;
  - "Manage email settings" and "Unsubscribe" links;
  - the company line and address.
- **Arabic:** `dir="rtl"`, right-aligned, Arabic strings, Arabic-Indic digits only in dates.
- **Job links:** `https://talentsouq.it.com/jobs/{id}?src=email&s={send_id}`. These open the app job page when it's installed (the universal and app links are live and in the current builds), and the website job page otherwise.

### 4.2 Strings

| Key | English | Arabic |
|---|---|---|
| Subject, 1 job | `New job match: {t1}` | `وظيفة جديدة تناسبك: {t1}` |
| Subject, 2 jobs | `Your daily job matches: {t1} & {t2}` | `وظائف تناسبك اليوم: {t1} و{t2}` |
| Subject, 3+ jobs | `Your daily job matches: {t1}, {t2} & more jobs` | `وظائف تناسبك اليوم: {t1}، {t2} والمزيد` |
| Subject, weekly | replace "daily" with "weekly" | replace اليوم with هذا الأسبوع |
| Preheader | `{n} new jobs picked for your profile` | `{n} وظائف جديدة مختارة لملفك` |
| Greeting | `Hi {name}, here are job opportunities for you` | `مرحباً {name}، إليك فرص عمل تناسبك` |
| No name | `Hi there, here are job opportunities for you` | `مرحباً، إليك فرص عمل تناسبك` |
| Experience | `{min}–{max} years` / `{min}+ years` | `{min}–{max} سنوات` / `{min}+ سنوات` |
| Easy Apply | `Easy Apply` | `تقديم سريع` (already in the app) |
| Today | `Today` | `اليوم` |
| Days | `{n}d` | `منذ {n} يوم` |
| See all | `See all your matches` | `عرض كل الوظائف المناسبة` |
| Nudge | `Add your skills and experience to get better matches.` | `أضف مهاراتك وخبراتك لتحصل على وظائف أنسب.` |
| Why | `You're getting this because job match emails are on for your TalentSouq account.` | `تصلك هذه الرسالة لأن رسائل الوظائف المناسبة مفعّلة في حسابك على TalentSouq.` |
| Manage | `Manage email settings` | `إدارة إعدادات البريد` |
| Unsubscribe | `Unsubscribe` | `إلغاء الاشتراك` |
| Client of | `Client of {agency}` | `عميل لدى {agency}` |

Truncate each title in the subject at 40 characters with "…". Keep the whole subject under 110 characters.

### 4.3 Headers
- `List-Unsubscribe: <https://<project>.supabase.co/functions/v1/email-unsubscribe?t={token}>, <mailto:support@talentsouq.it.com?subject=unsubscribe>`
- `List-Unsubscribe-Post: List-Unsubscribe=One-Click`

  These give the built-in "Unsubscribe" button in Gmail and iOS Mail. Pass them through Resend's `headers` field.
- `send-email` takes only `{to, subject, html}` today. Have `job-match-email` call Resend directly, the same way `send-email` does, so the transactional path stays unchanged.

---

## 5. Unsubscribe and preferences

- **Edge function `email-unsubscribe`** (no JWT; it uses the token):
  - `POST` (one-click from the mail app): turns job-match emails off and returns 200.
  - `GET`: changes nothing (mail scanners open every link) and redirects to `https://talentsouq.it.com/email/preferences?t={token}&unsubscribe=1`, where one tap confirms (or switches to weekly).
- **RPCs** (security definer, called by the website server with the token):
  - `email_prefs_by_token(t)` returns `{ on, frequency }`;
  - `email_prefs_set_by_token(t, on, frequency)`.
- **Website page `/email/preferences`:**
  - "You're unsubscribed from job match emails";
  - buttons **Switch to weekly instead** and **Turn back on**;
  - English and Arabic, following the `ts-locale` cookie or the `lang` query parameter;
  - no login;
  - `noindex`.
- Unsubscribing takes effect immediately: the matcher reads the preference at send time.

---

## 6. Tracking

- **Opens:** turn on open tracking for `talentsouq.it.com` in Resend. Add a Resend webhook (`email.opened`) to a small `resend-webhook` edge function, verified with the signing secret, that sets `job_match_email_sends.opened_at` by `resend_id`.
- **Clicks:**
  - the website job page logs a click when `src=email&s=` is present;
  - so does the app, on a deep link with those parameters;
  - both use the RPC `log_job_match_click(send_id, job_id)`, which sets `clicked_at` and `first_click_at`.
- **Applications:** `applications.source = 'email'` (§3).
- **Admin card:** sent, opened %, clicked %, and applications per week.

---

## 7. Tests (acceptance criteria → how they're proven)

| Criterion | Test |
|---|---|
| A complete profile gets an email when new matches exist | Integration: seed a seeker and 3 jobs, run the function in test mode, assert 1 send and 3 job rows. |
| No email without new matches | Run twice on the same day: no second send. Run the next day with no new jobs: no send. |
| The subject shows the real top titles | Unit test of the subject builder (1, 2 and 3+ jobs; EN and AR; truncation). |
| Card fields | A snapshot test of the HTML for a normal job, a confidential job, a job without a range, and an external job. |
| Easy Apply only where it applies | Same snapshots: no badge when `apply_url` is set. |
| A click opens the job, signed in where possible | Manual: on an iPhone with the app, tap in Gmail and in iOS Mail; without the app, it opens the website job page. |
| Displays well in iOS Mail, the Gmail app and desktop | Send test-mode emails to real Gmail and iCloud test inboxes; check light and dark mode, EN and AR. |
| Unsubscribe works immediately | Use Gmail's own Unsubscribe button and the footer link, then run the function: no send. |

Also: the `packages/shared` unit tests (§2), the existing suites green (`apps/mobile`, `packages/shared`, web `test`/`lint`/`typecheck`), and `node --test` for `match-score`.

---

## 8. Privacy policy line (EN, then the AR draft)

Add under "How we use data":
> We send job match emails based on your profile and job preferences. You can switch them off or change how often they arrive in the app or with the unsubscribe link in any of these emails. We record whether these emails are opened and which jobs are clicked, to improve the matches.

> نرسل إليك رسائل بالوظائف المناسبة بناءً على ملفك الشخصي وتفضيلاتك. يمكنك إيقافها أو تغيير عدد مرات وصولها من التطبيق أو عبر رابط إلغاء الاشتراك في أي من هذه الرسائل. ونسجّل فتح هذه الرسائل والوظائف التي يتم النقر عليها لتحسين الترشيحات.

Update the English page now. The Arabic line goes into `docs/legal/arabic-draft-privacy-and-terms.md`, which is still waiting for legal review.

---

## 9. Build order and release

| Step | Work | Estimate |
|---|---|---|
| 1 | Migration, types, settings, `jobCompanyLabel`, shared unit tests | 1 day |
| 2 | App: language sync, preferred countries and cities, email settings, client picker and confidential checkbox on post-job, confidential label, apply source | 2 days |
| 3 | `job-match-email` (matching, sending, records) and the cron | 2 days |
| 4 | Email HTML in EN and AR, plus snapshots | 1 day |
| 5 | Unsubscribe function and website preferences page; website confidential label | 1 day |
| 6 | Tracking: Resend webhook, click RPC, admin card and settings | 1 day |
| 7 | Test sends, fixes, and the team's approval of the test email | ½–1 day |
| | **Total** | **about 9 working days** |

**Release order:**
1. Migration.
2. Functions and secrets: `RESEND_WEBHOOK_SECRET`. `RESEND_API_KEY` already exists.
3. Website.
4. App OTA.
5. Admin app.
6. Test send to the team.
7. Turn `job_match_email_enabled` on.

Announce it to candidates with one in-app notification: "New: job matches by email. Change this in Settings."

---

## 10. Other open decisions (answered)

| Decision | Answer |
|---|---|
| **SMS provider** (phone login codes, and WhatsApp in Phase 2 R5) | **Twilio Verify.** Supabase Auth supports it natively for phone OTP, and Twilio and Twilio Verify are the only Supabase providers that can send codes over WhatsApp (Supabase docs, checked 8 Dec), so one account covers both. UAE and Saudi SMS need a **registered sender ID**: start that registration as soon as the account exists. |
| **Phase 2 data location (UAE or KSA)** | **Not possible on Supabase.** Its regions (checked 8 Dec) include none in the Middle East; the nearest are Mumbai and Zurich, which is where we are now. Choices: keep Zurich (recommended; get a legal OK on transfers), or self-host the whole stack on an AWS UAE region (weeks of work plus ongoing operations). Tell the team before Phase 2. |
| **UAE Pass / Nafath (R6)** | Apply for **UAE Pass** now: Triovate is a UAE company. For **Nafath**, check eligibility first, because it is aimed at Saudi-registered service providers. Don't build until access is granted. |
| **Updates on first open** | **Yes.** On app start, check for an update and apply it before showing the app (`expo-updates`: `checkForUpdateAsync` → `fetchUpdateAsync` → `reloadAsync`, with a 3-second limit so a slow network never blocks start-up). This is JavaScript only, so it ships by OTA. |
| **App icon and splash still teal** | **Yes**, in the next store build. It needs native builds, so do it once, together with the next build. It doesn't affect v3. |

---

## 11. As built (8 Dec 2026)

Where the build differs from, or adds to, the sections above:

- **Test mode** also takes `{ "preview": true }` with `onlyUserIds`: it returns the rendered emails and records and sends nothing. Test mode ignores the kill switch and the weekday, but a user still gets one email per UAE day.
- **Paging:** the function processes 500 seekers and hands the next page to itself (`{ offset }`), so the cron stays a single call.
- **City bonus** only reorders jobs; a job must reach `job_match_min_score` on its own score.
- **Arabic emails** use the employer's Arabic job title when there is one.
- **Company line:** confidential jobs read "Client of {agency}" with the agency's logo and initial, in the email, app and website. Non-confidential client jobs still show the posting organisation, as before.
- **Guard:** a trigger refuses a `client_company_id` that belongs to another organisation.
- **Website:** `private.public_job_card` now returns `is_confidential`. Clicks from emails are logged server-side on the job page.
- **App:** the start-up update check runs only in release builds (`Updates.isEnabled`); a download that finishes after 3 seconds applies on the next launch, never mid-session.
- **Local testing:** with local Supabase, the `E2E_MOCK_PROVIDERS_URL` secret points Resend (and the other outside services) at the mock server in `tools/e2e-mocks`; see `supabase/functions/_shared/providers.ts`. It is ignored outside a local stack.

