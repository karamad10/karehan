# Agency Report Launch Fixes — Mobile, Shared & Supabase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **GIT RULE — DO NOT COMMIT OR PUSH.** Karam handles all git. "Checkpoint" = stop and report what is ready; never `git add`/`commit`/`push`.

**Goal:** Fix every app-side finding in WP Scape report RPT-2026-014: Arabic leaks, raw enum values (`on_site`), UTC interview times, the wrong sign-up tagline, two competing slogans, unneeded Android permissions, install size, and the missing public data the website needs.

**Architecture:** Bilingual labels move into `@talentsouq/shared`; composite strings become interpolated translation keys; a source-scanning test fails whenever a UI string has no Arabic entry. Two migrations: seeker timezone + local-time interview notification, and a set of security-definer RPCs that feed the public website. Android permissions are blocked in `app.json`; R8/resource shrinking comes from `expo-build-properties`.

**Tech Stack:** Expo SDK 56 / RN 0.85, expo-router, jest-expo + @testing-library/react-native, TypeScript ~6.0.3, Supabase Postgres 17, ts-jest DB integration tests.

**Spec:** `docs/superpowers/specs/2026-09-29-agency-report-launch-fixes-design.md` · **Report (EN):** `../talentSouq/docs/reports/2026-09-27-wpscape-brand-and-digital-presence-study-en.md` · **Owner actions:** `TODO-AGENCY-REPORT.md` (treated as done).

## Global Constraints

- Never change `owner`, `slug`, `ios.bundleIdentifier`, `android.package` (`karehans-organization` / `karehan` / `com.karehan.app`). Never touch the keystore.
- Translation keys are the English strings; `t(key, vars)` interpolates `{name}` placeholders. User content (names, titles, descriptions) stays `raw`.
- Tagline (decision D1): EN `Opportunity meets ambition.` · AR `الفرصة تلتقي بالطموح.` Signature: `by Triovate` (Latin in both languages).
- Region copy (D5): "the Gulf and Syria" / «الخليج وسوريا».
- Contact addresses (D3): `privacy@talentsouq.it.com`, `hello@talentsouq.it.com`, `accounts@talentsouq.it.com`.
- Default timezone when unknown: `Asia/Dubai`.
- Checks: `pnpm --filter @talentsouq/mobile typecheck && pnpm --filter @talentsouq/mobile lint && pnpm --filter @talentsouq/mobile test`, `pnpm --filter @talentsouq/shared test`, DB tests `pnpm --filter @talentsouq/db-tests test:integration` (needs `pnpm dev:setup` for the local stack).
- New migrations: `pnpm dlx supabase migration new <name>`; regenerate types with `pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts`.
- Production DB push is DB-only: `pnpm dlx supabase@2.116.0 db push --linked --include-all --yes --skip-vault`. Never `pnpm deploy` (it queues store builds).

## Review Focus

1. **Arabic user with an unknown enum value** (a future `internship` employment type) → label falls back to a humanised English word, never `on_site`-style snake case. Pinned in Task 1.
2. **Seeker whose device reports an invalid or missing timezone** → notification still says a time and a zone (`Asia/Dubai`), never throws inside the trigger. Pinned in Task 6.
3. **A string added next month without Arabic** → CI fails with the file and string named. Pinned in Task 4.
4. **Signed-out visitor probing the public RPCs** with a paused, draft, hidden, expired or test-data job, or an unpublished career slug → `null` / excluded, and no `employer_id`, contact email or moderation column in any payload. Pinned in Task 10.
5. **Employer who declined push once** → never re-prompted automatically; the settings switch still works. Pinned in Task 7.

---

### Task 1: Shared bilingual enum labels

**Files:**
- Create: `packages/shared/src/job-labels.ts`, `packages/shared/src/__tests__/job-labels.test.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces — Produces:**
```ts
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string>; // "Full-time" | "Part-time" | "Contract" | "Freelance"
export const LOCATION_MODE_LABELS: Record<LocationMode, string>;     // "On-site" | "Remote" | "Hybrid"
export function employmentTypeLabel(v: string | null | undefined): string | null;
export function locationModeLabel(v: string | null | undefined): string | null;
export function humanizeEnum(v: string): string; // "full_time" -> "Full time"
```

- [ ] **Step 1: Failing test** — `job-labels.test.ts`:
```ts
import { EMPLOYMENT_TYPES, LOCATION_MODES } from "../job-types";
import { employmentTypeLabel, locationModeLabel, humanizeEnum, EMPLOYMENT_TYPE_LABELS, LOCATION_MODE_LABELS } from "../job-labels";
it("labels every known value", () => {
  for (const v of EMPLOYMENT_TYPES) expect(EMPLOYMENT_TYPE_LABELS[v]).toMatch(/^[A-Z]/);
  for (const v of LOCATION_MODES) expect(LOCATION_MODE_LABELS[v]).toMatch(/^[A-Z]/);
  expect(locationModeLabel("on_site")).toBe("On-site");
  expect(employmentTypeLabel("full_time")).toBe("Full-time");
});
it("never leaks snake_case for unknown values", () => {
  expect(employmentTypeLabel("internship_paid")).toBe("Internship paid");
  expect(humanizeEnum("on_site")).toBe("On site");
});
it("returns null for empty input", () => {
  expect(locationModeLabel(null)).toBeNull();
  expect(employmentTypeLabel("")).toBeNull();
});
```
- [ ] **Step 2:** `pnpm --filter @talentsouq/shared test job-labels` → FAIL (module missing).
- [ ] **Step 3: Implement** `job-labels.ts`:
```ts
import type { EmploymentType, LocationMode } from "./job-types";
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time", part_time: "Part-time", contract: "Contract", freelance: "Freelance",
};
export const LOCATION_MODE_LABELS: Record<LocationMode, string> = {
  on_site: "On-site", remote: "Remote", hybrid: "Hybrid",
};
export function humanizeEnum(v: string): string {
  const s = v.replaceAll("_", " ").trim();
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}
export function employmentTypeLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return (EMPLOYMENT_TYPE_LABELS as Record<string, string>)[v] ?? humanizeEnum(v);
}
export function locationModeLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return (LOCATION_MODE_LABELS as Record<string, string>)[v] ?? humanizeEnum(v);
}
```
  Add `export * from "./job-labels";` to `index.ts`.
- [ ] **Step 4:** Run → PASS. **Checkpoint.**

### Task 2: Use the labels at every enum render site

**Files (modify):** `apps/mobile/src/ui/JobCard.tsx:67-68`, `apps/mobile/app/(seeker)/job-detail.tsx:84-90`, `apps/mobile/app/(employer)/jobs.tsx:218-221`, `apps/mobile/app/(employer)/post-job.tsx:190,197`, `apps/mobile/app/(seeker)/job-filters.tsx:51-52` (`humanize`), `apps/mobile/src/i18n/translations.ts`
**Test:** `apps/mobile/src/ui/__tests__/JobCard.test.tsx`, new `apps/mobile/app/(seeker)/__tests__/job-detail-meta.test.tsx` is not needed — the pure helper in Step 3 is tested instead.

- [ ] **Step 1: Failing test** — append to `JobCard.test.tsx` (renders through the real table in Arabic):
```tsx
import { I18nContext } from "../../i18n/I18nProvider";
import { translate } from "../../i18n/translate";
const ar = { language: "ar" as const, isRTL: true, setLanguage: async () => {}, t: (k: string, v?: Record<string, string | number>) => translate("ar", k, v) };
it("renders work mode and type in Arabic, never as raw enum values", () => {
  render(<I18nContext.Provider value={ar}><JobCard job={{ ...job, location_mode: "on_site" } as any} company={{ name: "Careem" }} bookmarked={false} onPress={jest.fn()} onBookmark={jest.fn()} /></I18nContext.Provider>);
  expect(screen.queryByText(/on_site|full_time/)).toBeNull();
  expect(screen.getByText(/في الموقع/)).toBeOnTheScreen();
  expect(screen.getByText(/دوام كامل/)).toBeOnTheScreen();
});
```
  (Needs Task 3's `translate.ts`; do Task 3 Step 3 first if executing strictly in order.)
- [ ] **Step 2:** Run `pnpm --filter @talentsouq/mobile test JobCard` → FAIL.
- [ ] **Step 3: Implement**
  - `JobCard.tsx`: `i18n.t(employmentTypeLabel(job.employment_type) ?? "")`, same for `locationModeLabel`; filter empty.
  - `job-detail.tsx`: build the meta line with `i18n.t(employmentTypeLabel(j.employment_type) ?? "")`, `i18n.t(locationModeLabel(j.location_mode) ?? "")`, and replace `` `closes ${j.application_deadline}` `` with `i18n.t("Closes {date}", { date: formatDate(j.application_deadline, i18n.language) })`. Also `sal` fallback `"Not disclosed"` → `i18n.t("Not disclosed")`, and the section label `` `About ${c.company_name ?? "the company"}` `` → `i18n.t("About {company}", { company: c.company_name ?? i18n.t("the company") })` passed with `SectionCard` `raw` handling (see Task 5).
  - Add `apps/mobile/src/lib/formatDate.ts`: `export function formatDate(iso: string | null | undefined, language: "en" | "ar", opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) { if (!iso) return ""; const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(language === "ar" ? "ar" : "en-GB", opts); }` and use it in `jobs.tsx:221`, `applications.tsx:77`, `InboxScreen.tsx:81`, `ThreadScreen.tsx:147` (`toLocaleString` → `formatDate(..., { dateStyle: "medium", timeStyle: "short" })`), `NotificationCentre.tsx:73`, `billing.tsx:80`, `credits.tsx:85,106,107`, `members.tsx:221`, `branding.tsx:193`, `ats.tsx:118`, `job-applicants.tsx:83`, `invites.tsx:69`, `MyPosts.tsx:79`, `AiAssistCard.tsx:121`.
  - `employer/jobs.tsx:218-219` and `post-job.tsx:190,197`: use the shared label helpers inside `i18n.t(...)`.
  - `job-filters.tsx`: replace local `humanize` with `humanizeEnum` from shared, and option labels with `employmentTypeLabel`/`locationModeLabel`.
  - `translations.ts` `ar`: add `"Full-time": "دوام كامل"`, `"Part-time": "دوام جزئي"`, `"On-site": "في الموقع"`, `"Closes {date}": "يُغلق في {date}"`, `"Not disclosed": "غير معلن"`, `"About {company}": "عن {company}"`, `"the company": "الشركة"`. Keep existing `"Full Time"`/`"On Site"` keys until Task 4 removes dead keys.
  - Add `formatDate` unit test `apps/mobile/src/lib/__tests__/formatDate.test.ts` (valid ISO, invalid string → "", null → "").
- [ ] **Step 4:** Run mobile tests → PASS. **Checkpoint.**

### Task 3: Testable translator + fix the three wrong copy findings

**Files:**
- Create: `apps/mobile/src/i18n/translate.ts`
- Modify: `apps/mobile/src/i18n/I18nProvider.tsx`, `apps/mobile/app/(auth)/sign-up.tsx:57-62`, `apps/mobile/app/(auth)/role.tsx`, `apps/mobile/src/ui/AuthHeader.tsx`, `apps/mobile/src/about/AboutScreen.tsx`, `apps/mobile/src/i18n/translations.ts`
- Test: `apps/mobile/app/(auth)/__tests__/sign-up.test.tsx`, `apps/mobile/app/(auth)/__tests__/role.test.tsx`

- [ ] **Step 1: Failing tests**
  - `sign-up.test.tsx`: `it("shows the seeker line to a job seeker", () => { render(<SignUpScreen />); expect(screen.getByText("Find the right opportunity for your future.")).toBeOnTheScreen(); expect(screen.queryByText(/Hire faster/)).toBeNull(); });` plus a case with `useLocalSearchParams` returning `{ role: "employer" }` expecting "Hire faster. Post once, reach everyone." (make the mock a `let mockParams` variable).
  - `role.test.tsx`: `expect(screen.getByText("Opportunity meets ambition.")).toBeOnTheScreen(); expect(screen.queryByText("Find Talent. Build Futures.")).toBeNull(); expect(screen.getByText("by Triovate")).toBeOnTheScreen();`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement**
  - `translate.ts`:
```ts
import { type Language, translations } from "./translations";
export function interpolate(value: string, vars?: Record<string, string | number>) {
  if (!vars) return value;
  return Object.entries(vars).reduce((acc, [k, r]) => acc.replaceAll(`{${k}}`, String(r)), value);
}
export function translate(language: Language, key: string, vars?: Record<string, string | number>) {
  return interpolate(translations[language][key] ?? key, vars);
}
```
    `I18nProvider.tsx` imports both and drops its local `interpolate`.
  - `sign-up.tsx` subtitle: `accountKind === "individual" ? "Search verified talent across MENA. No company account needed." : role === "employer" ? "Hire faster. Post once, reach everyone." : "Find the right opportunity for your future."`
  - `role.tsx`: headline → `Opportunity meets ambition.`; body → `The recruitment platform connecting talent in the Gulf and Syria with the teams hiring there.`; `by TRIOVATE` → `by Triovate` (keep `raw`).
  - `AuthHeader.tsx`: under the `TalentSouq` wordmark render `<Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>by Triovate</Text>` (signature everywhere, report §7).
  - `AboutScreen.tsx`: `"Hiring across the Gulf, without the noise."` → `"Hiring across the Gulf and Syria, without the noise."`; body line → `"…hiring across the UAE, Saudi Arabia, the wider Gulf and Syria."`; `LINKS.contact` → `mailto:hello@talentsouq.it.com`; drop its local `LINKS` and import from `src/lib/links.ts`.
  - `translations.ts` `ar`: `"Opportunity meets ambition.": "الفرصة تلتقي بالطموح."`, `"The recruitment platform connecting talent in the Gulf and Syria with the teams hiring there.": "منصة التوظيف التي تربط الكفاءات في الخليج وسوريا بالفرق التي توظّف هناك."`, `"Find the right opportunity for your future.": "اعثر على الفرصة المناسبة لمستقبلك."`, `"Hire faster. Post once, reach everyone.": "وظّف أسرع. انشر مرة واحدة وتصل إلى الجميع."`, `"Search verified talent across MENA. No company account needed.": "ابحث عن كفاءات موثّقة في المنطقة دون حساب شركة."`, and replace the two About keys with the Syria-inclusive versions (Arabic: «التوظيف في الخليج وسوريا، بلا ضجيج.» and «…في الإمارات والسعودية وسائر دول الخليج وسوريا.»).
- [ ] **Step 4:** Run → PASS. **Checkpoint.**

### Task 4: Arabic coverage test (fails CI on any untranslated string)

**Files:**
- Create: `packages/shared/src/__tests__/i18nCoverage.test.ts`, `apps/mobile/src/i18n/untranslatable.ts`

- [ ] **Step 1: Write the test.** Same filesystem pattern as `uiConsistency.test.ts` (`ROOT = join(__dirname, "../../../../apps/mobile")`). It collects string literals from: JSX props `label|title|body|subtitle|eyebrow|hint|placeholder|quietLabel|action|message|searchPlaceholder|retryLabel|note|accessibilityLabel`; string literals inside those props' `{…}` expressions (except after `===`/`!==`/`case`); `t("…")`, `tr("…")`, `translate("…")`, `i18n.t("…")`; `<Text>`/`<Display>` children without `raw`; `Alert.alert("…", "…")`; object keys `label|title|text|description|hint|body` that start with a capital. It splits `SectionCard` labels on `" — "` (the component renders the halves separately), strips comments, decodes `&amp;`, and ignores URLs, identifiers, and single lowercase tokens. It reads the `ar` keys from `src/i18n/translations.ts` and the allowlist from `untranslatable.ts`, and asserts:
```ts
it("every UI string has an Arabic translation", () => {
  expect(missing).toEqual([]); // each entry printed as `"string"  ← file.tsx`
});
it("the allowlist has no stale entries", () => {
  expect(ALLOW.filter((s) => !found.has(s))).toEqual([]);
});
```
  A working prototype of the scanner is in the session scratchpad (`scan.js`); against today's source it reports **365** missing strings.
- [ ] **Step 2:** `untranslatable.ts`: `export const UNTRANSLATABLE = ["TalentSouq", "TalentAi", "Google", "GitHub", "LinkedIn", "TestGorilla", "by Triovate", "https://…", "https://provider.com/take/{token}", "https://youtube.com/watch?v=…", "colleague@company.com", "acme-recruiting"] as const;`
- [ ] **Step 3:** Run `pnpm --filter @talentsouq/shared test i18nCoverage` → FAIL listing ~365 strings. This is the work list for Task 5.
- [ ] **Step 4:** Remove dead keys that no call site uses any more (the `"01 · Find — …"`, `"Full Time"`, `"On Site"` family). Add a third assertion that fails on `ar` keys not referenced by the scan, with an allowlist for keys built dynamically (status labels, credit labels, plan labels, completeness labels, category names).

### Task 5: Close the gap — fix composite strings, then add the Arabic

**Files (modify):** `apps/mobile/src/ui/{SectionCard,Input,StatusPill,StatStrip,FormNotice,HeroPanel,CardCarousel,PillPicker,SegmentedControl,AppErrorBoundary,Skeleton}.tsx`, the call sites listed below, `apps/mobile/src/i18n/translations.ts`

- [ ] **Step 1: Primitives translate what they receive.**
  - `SectionCard`: add `count?: number`; title renders `count === undefined ? title : \`${title} · ${count}\``. Callers `folders.tsx:80,164`, `members.tsx:145,211`, `branding.tsx:247,260`, `assessments.tsx:149` pass `label="Folders" count={n}` instead of template strings.
  - `Input`: `placeholder={input.placeholder ? i18n.t(input.placeholder) : undefined}`.
  - `StatusPill`: `const text = i18n.t(label); <Badge label={count === undefined ? text : \`${text} · ${count}\`} … />` (Badge already translates plain strings; pass `raw` via a new `raw` prop on Badge to avoid double lookup).
  - `ErrorFallback`: wrap `title`, `body`, `retryLabel` with `translate(language, …)` read from `I18nContext` (it renders outside ThemeProvider but inside I18nProvider).
  - `FormNotice`, `HeroChip`, `PillPicker` label, `SegmentedControl` option text, `Skeleton` `accessibilityLabel="Loading"`: translate with `i18n.t`.
- [ ] **Step 2: Composite call sites → interpolated keys.**
  `sign-up.tsx:339,347` (`"We sent a 6-digit code and confirmation link to {email}. …"`), `billing.tsx:243-289,455-470,433` (`"Move to {plan}"`, `"Start {plan}"`, `"Start {plan} · monthly"`, `"You're on {plan}"`, `"Your plan stays active until {date} and will not renew."`, `"Not included — needs {plan}"`, alert buttons `Cancel/Confirm/Keep plan/End subscription` via `i18n.t`, `TIER_FEATURES` strings rendered with `i18n.t`), `profile.tsx:139` / employer `profile.tsx:99` (`"Complete your profile · {count} left"`), `credits.tsx:125` (`"Buy {pack}"`), `profile-setup.tsx:404` + `p-skills.tsx:62` (`'Add "{skill}" as a custom skill'`), `jobs.tsx:138` (`"{count} closing within {days} days."`), seeker `jobs.tsx:103` (`"Saved ({count})"`), `apply.tsx:33` (`"for {title} — using your profile"` / `"… + CV"`), `SkillMarketCard.tsx` (whole sentences: `"Most asked for, across {count} live roles"`, `"Your requirements, across {count} open roles"`, `"{count} in-demand skills are missing from your profile"`, `"You have {covered} of the top {total} most-requested skills"`, `"Required on {count} open roles · {supply} of {sample} candidates have it"`), `CompanionHero.tsx` (`"{count} roles worth a look"`, `"{count} candidates worth a look"`, `"Best fit {percent}%"`, `"Next search in {count} days"`), `AiAssistCard.tsx:64,86,121` (`"This needs {cost} · {remaining} left"`, `"{cost} AI credits · {remaining} left"`, `"Saved draft · {date} · review before you use it"`), `branding.tsx:193` (`"Your career page and logo are included until {date}. …"`), `employer/home.tsx:21` and seeker `home.tsx` (`greetingLabel()` → keys `"Good morning"/"Good afternoon"/"Good evening"` already exist; render through `t`), `PostRow.tsx:97`, `timeAgo.ts` (return keys `"now"`, `"{n}m"`, `"{n}h"`, `"{n}d"`, `"{n}w"` and translate at the call site: AR «الآن»، «منذ {n} د»، «منذ {n} س»، «منذ {n} ي»، «منذ {n} أسبوع»), `SignalRow.tsx` `agoLabel` (`"Today"`, `"{n}d"`), `interviews.tsx:613` status label via `i18n.t` with keys `"Completed"/"Canceled"/"No show"`.
- [ ] **Step 3: Notification titles.** Titles/bodies come from SQL and edge functions in English. In `NotificationCentre.tsx`, render `n.title` through `i18n.t` (keys: `"New applicant"`, `"Application update"`, `"Interview scheduled"`, `"New job for you"`, `"Allowance running low"`, `"Allowance used up"`, `"Top-up added"`, `"Subscription ending"`, `"Subscription ended"`, `"Payment failed"`); bodies stay as sent (they contain user data). Push notifications stay English until a per-user language column exists (listed as a follow-up in the TODO).
- [ ] **Step 4: Add Arabic for every remaining string** the coverage test lists, in `translations.ts` under a new `// ── Agency report 2026-09 ──` block. Translations follow the existing table's register (Modern Standard Arabic, «تالنت سوق», sentence case). Priority order for review: the report's named strings (Talent search «البحث عن المواهب», Applicant tracking «تتبع المتقدمين», Message applicant «مراسلة المتقدم», Submitted «مُرسل», Under review «قيد المراجعة», Shortlisted «في القائمة المختصرة», Not selected «لم يتم الاختيار», Browse jobs «تصفّح الوظائف», Find roles now «ابحث عن وظائف الآن», Preferences «التفضيلات», Legal «قانوني»), then auth/onboarding, then employer tools.
- [ ] **Step 5:** Update pinned English tests that change: `SeekerDashboard.test.tsx` (unchanged in English), `EmployerDashboard.test.tsx`, `MatchesScreen.test.tsx:113,119` (new sentence keys), `timeAgo.test.ts` (now returns keys + vars; test `formatTimeAgo(iso, "en")` wrapper instead).
- [ ] **Step 6:** `pnpm --filter @talentsouq/shared test && pnpm --filter @talentsouq/mobile test && pnpm --filter @talentsouq/mobile typecheck && pnpm --filter @talentsouq/mobile lint` → all green, coverage test reports 0 missing. **Checkpoint.**

### Task 6: Interview notification in the seeker's local time

**Files:**
- Create: `supabase/migrations/<ts>_profile_timezone_and_interview_local_time.sql`, `supabase/tests/interview-notification.integration.test.ts`
- Modify: `apps/mobile/src/auth/AuthProvider.tsx:237`, `apps/mobile/src/notifications/NotificationCentre.tsx`, `packages/shared/src/database.types.ts` (regenerated)

- [ ] **Step 1: Failing DB test**
```ts
import { createClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser, postJob } from "./helpers";
const service = () => createClient(URL, SERVICE, wsOpts);
async function scheduleFor(tz: string | null) {
  const e = await makeUser("employer"); const s = await makeUser("job_seeker");
  if (tz !== undefined) await service().from("profiles").update({ timezone: tz }).eq("id", s.id);
  const jobId = await postJob(e);
  const { data: app } = await s.client.from("applications").insert({ job_id: jobId, seeker_id: s.id }).select("id").single();
  await e.client.from("interviews").insert({ application_id: app!.id, employer_id: e.id, scheduled_at: "2026-12-01T16:00:00Z" });
  const { data } = await s.client.from("notifications").select("body, data").eq("type", "interview_scheduled").single();
  return data!;
}
it("formats the time in the seeker's zone and ships the instant", async () => {
  const n = await scheduleFor("Asia/Damascus");
  expect(n.body).toContain("19:00");            // UTC+3
  expect(n.body).toContain("Asia/Damascus");
  expect(n.body).not.toContain("UTC");
  expect((n.data as any).scheduledAt).toBe("2026-12-01T16:00:00+00:00");
});
it("falls back to Asia/Dubai for a missing or bogus zone", async () => {
  expect((await scheduleFor(null)).body).toContain("20:00 Asia/Dubai");
  expect((await scheduleFor("Mars/Olympus")).body).toContain("Asia/Dubai");
});
```
- [ ] **Step 2:** Run → FAIL (column missing).
- [ ] **Step 3: Migration**
```sql
alter table public.profiles add column if not exists timezone text;

create or replace function public.notify_interview_scheduled()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_seeker_id uuid; v_title text; v_tz text;
begin
  select a.seeker_id, j.title, p.timezone into v_seeker_id, v_title, v_tz
  from public.applications a
  join public.jobs j on j.id = a.job_id
  join public.profiles p on p.id = a.seeker_id
  where a.id = new.application_id;
  if v_seeker_id is null then return new; end if;
  if v_tz is null or not exists (select 1 from pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Dubai';
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  values (v_seeker_id, 'interview_scheduled', 'Interview scheduled',
    coalesce(v_title, 'Your application') || ' · ' ||
      to_char(new.scheduled_at at time zone v_tz, 'Mon DD, HH24:MI') || ' ' || v_tz,
    jsonb_build_object('interviewId', new.id, 'applicationId', new.application_id,
                       'scheduledAt', new.scheduled_at, 'timezone', v_tz));
  return new;
end; $$;
revoke execute on function public.notify_interview_scheduled() from public, anon, authenticated;
```
  (`profiles` "own profile update" policy already lets the user write their own `timezone`; the privileged-column guard only protects `role`/`status`.)
- [ ] **Step 4: App writes the zone.** `AuthProvider.tsx:237`: `.update({ last_active_at: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null })`. Add a test in `AuthProvider.test.tsx` asserting the update payload includes `timezone` (extend the mock's `update` to record its argument).
- [ ] **Step 5: App shows device-local time.** `NotificationCentre.tsx`: for `n.type === "interview_scheduled" && n.data?.scheduledAt`, render the body as `` `${jobTitle} · ${formatDate(n.data.scheduledAt, language, { dateStyle: "medium", timeStyle: "short" })}` `` where `jobTitle` is `n.body.split(" · ")[0]`. Pure helper `interviewNotificationBody(n, language)` in `src/notifications/body.ts` with a unit test.
- [ ] **Step 6:** Regenerate types; run DB + mobile tests → PASS. **Checkpoint.**

### Task 7: Android permissions and a push pre-prompt

**Files:**
- Modify: `apps/mobile/app.json`, `apps/mobile/src/notifications/usePushRegistration.ts`, `apps/mobile/app/_layout.tsx:84`
- Create: `apps/mobile/src/notifications/PushPrompt.tsx`, `packages/shared/src/__tests__/appConfigContract.test.ts`, `apps/mobile/src/notifications/__tests__/usePushRegistration.test.ts`

- [ ] **Step 1: Failing contract test** (reads `apps/mobile/app.json` as JSON):
```ts
const app = JSON.parse(readFileSync(join(__dirname, "../../../../apps/mobile/app.json"), "utf8")).expo;
const picker = app.plugins.find((p: any) => Array.isArray(p) && p[0] === "expo-image-picker");
it("never requests the microphone", () => expect(picker[1].microphonePermission).toBe(false));
it("blocks overlay and audio permissions", () => {
  expect(app.android.blockedPermissions).toEqual(expect.arrayContaining(["android.permission.RECORD_AUDIO", "android.permission.SYSTEM_ALERT_WINDOW"]));
});
it("keeps the store identity fixed", () => {
  expect([app.slug, app.owner, app.android.package, app.ios.bundleIdentifier]).toEqual(["karehan", "karehans-organization", "com.karehan.app", "com.karehan.app"]);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** `app.json`: `"microphonePermission": false` on the image-picker plugin; `"android": { …, "blockedPermissions": ["android.permission.RECORD_AUDIO", "android.permission.SYSTEM_ALERT_WINDOW"] }`; camera/photo strings become `"Allow $(PRODUCT_NAME) to use the camera to take your profile photo."` (iOS explains the reason; Android asks at the moment of "Take photo", already the case in `useAvatarUpload.ts`).
- [ ] **Step 4: Push pre-prompt.** `usePushRegistration(userId, { mayAsk })`: if permission is `granted` register silently; if `undetermined` and `mayAsk`, do nothing and expose `needsPrompt: true`. `PushPrompt` (a `Sheet` with title `"Stay on top of your applications"`, body `"We'll notify you when an employer replies or schedules an interview. You can change this any time in Settings."`, actions `"Turn on notifications"` / `"Not now"`) is shown once from `Guard` after onboarding; "Not now" writes SecureStore key `talentsouq.pushPromptDismissed=1` and is never re-shown. Tests: undetermined + dismissed → `requestPermissionsAsync` not called; "Turn on" → called once.
- [ ] **Step 5: Verify on a real build** (after Karam's preview build): `unzip -p app.aab base/manifest/AndroidManifest.xml | strings | grep -E "RECORD_AUDIO|SYSTEM_ALERT_WINDOW"` → no output. **Checkpoint.**

### Task 8: Smaller app

**Files:** `apps/mobile/package.json`, `apps/mobile/app.json`, `docs/launch/app-size.md` (new)

- [ ] **Step 1: Baseline.** Record the installed size of the current Play internal build (Settings → Apps → TalentSouq → Storage) and the AAB size in `docs/launch/app-size.md`.
- [ ] **Step 2: Remove unused packages** (zero imports verified): `pnpm --filter @talentsouq/mobile remove @expo-google-fonts/fraunces @expo-google-fonts/hanken-grotesk @expo-google-fonts/poppins react-native-web`. Run `pnpm --filter @talentsouq/mobile exec expo-doctor` → no new errors.
- [ ] **Step 3: Enable shrinking.** `pnpm --filter @talentsouq/mobile exec expo install expo-build-properties` (SDK 56 range `~56.0.25`), then add plugin `["expo-build-properties", { "android": { "enableMinifyInReleaseBuilds": true, "enableShrinkResourcesInReleaseBuilds": true, "extraProguardRules": "-keep class io.legere.pdfiumandroid.** { *; }\n-keep class com.github.barteksc.pdfviewer.** { *; }\n-keep class com.RNFetchBlob.** { *; }\n-keep class com.ReactNativeBlobUtil.** { *; }" } }]`. Extend the Task 7 contract test to assert the plugin and both flags.
- [ ] **Step 4: Measure again** on a `preview` build: launch, open a PDF CV, upload a photo, receive a push. If anything crashes, set both flags back to `false` (keep Step 2) and note it in `app-size.md`. **Checkpoint.**

### Task 9: One contact domain, Syria in the copy

**Files:** `apps/mobile/src/lib/links.ts`, `apps/mobile/src/about/AboutScreen.tsx`, `apps/mobile/src/home/SeekerDashboard.tsx:71`, `apps/mobile/src/employer/EmployerDashboard.tsx:176`, `apps/admin/app/privacy/page.tsx:34`, `apps/admin/app/terms/page.tsx:33`, `docs/launch/store-listing.md`, `docs/legal/privacy-policy.md:190`

- [ ] **Step 1:** `links.ts`: `export const CONTACT = { privacy: "privacy@talentsouq.it.com", hello: "hello@talentsouq.it.com", accounts: "accounts@talentsouq.it.com" } as const;` and `ACCOUNT_MANAGER_EMAIL = CONTACT.accounts`. Add a test `src/lib/__tests__/links.test.ts` asserting every address ends in `@talentsouq.it.com` and `grep`-style scan of `src`+`app` finds no `talentsouq.com` string.
- [ ] **Step 2:** Copy: `"Browse openings across the GCC, or pick up where you left off."` → `"Browse openings across the Gulf and Syria, or pick up where you left off."`; `"Search verified talent across the GCC and international markets."` → `"Search verified talent across the Gulf, Syria and international markets."` (update keys + Arabic).
- [ ] **Step 3:** Admin legal pages: `privacy@talentsouq.com` → `privacy@talentsouq.it.com`.
- [ ] **Step 4:** `store-listing.md`: replace "built for the Gulf" / "Gulf jobs" with "the Gulf and Syria"; subtitle stays `Find jobs. Hire talent.`; promo text adds `by Triovate`; keywords add `Syria,سوريا`; Arabic blocks updated the same way; "Upgrade to Pro" → the current plan names (Basic / Premium). **Checkpoint.**

### Task 10: Public RPCs for the website

**Files:** `supabase/migrations/<ts>_public_board.sql`, `supabase/tests/public-board.integration.test.ts`, `packages/shared/src/database.types.ts`

- [ ] **Step 1: Failing tests** (anon client as in `public-job.integration.test.ts`):
  - `public_jobs({})` returns an active job; excludes `paused`, `draft`, `hidden_by_admin`, `is_test_data`, past `application_deadline`.
  - Item keys equal exactly the JobCard whitelist in the spec §4.2 (no `employer_id`, `moderation_reason`, `embedding`, `contact_email`).
  - `p_q` matches title/`title_ar`/company; a `%` in `p_q` is matched literally; `p_limit: 500` returns ≤ 100.
  - Facet counts equal item counts per category.
  - `public_companies()` lists an employer with a public job, `open_roles` correct, no contact columns.
  - `public_career_page('slug')` → `null` when `career_page_enabled = false`; returns company + jobs + only `is_published` media when enabled.
  - `public_job` now excludes `is_test_data` and returns `title_ar`, `company_career_slug`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Migration** — `private.public_job_card(j public.jobs, ep public.employer_profiles) returns jsonb` building the whitelist (`summary` = `left(regexp_replace(j.description, '\s+', ' ', 'g'), 180)`, `external_apply` = `j.apply_url is not null`); `public.public_jobs(...)` as a `language sql stable security definer set search_path = public` function with a CTE `visible` applying the visibility rule, `ilike '%' || replace(replace(replace(left(coalesce(p_q,''),80),'\','\\'),'%','\%'),'_','\_') || '%' escape '\'`, `order by case when p_sort='recent' then created_at end desc, is_featured desc`, `limit least(greatest(coalesce(p_limit,60),1),100) offset greatest(coalesce(p_offset,0),0)`, facets via `jsonb_agg` over grouped counts; `public.public_companies()`; `public.public_career_page(p_slug text)`; `create or replace` `public_job` with the added columns and `is_test_data = false`. `revoke … from public; grant execute … to anon, authenticated;` for each.
- [ ] **Step 4:** Regenerate types; DB tests PASS; `pnpm dlx supabase db advisors --local` shows no new errors. **Checkpoint — must be pushed to production before the web plan's tasks 5–9 ship.**

### Task 11: Direct-download APK profile

**Files:** `apps/mobile/eas.json`

- [ ] **Step 1:** Add profile `"apk": { "extends": "production", "distribution": "internal", "android": { "buildType": "apk" }, "autoIncrement": false }`. Extend the contract test: `eas.json` has `build.apk.android.buildType === "apk"` and `submit.production` unchanged.
- [ ] **Step 2:** Document in `docs/launch/app-size.md`: `cd apps/mobile && pnpm dlx eas-cli build --platform android --profile apk` (Karam runs it; the APK URL goes into the web app's `NEXT_PUBLIC_ANDROID_APK_URL`). **Checkpoint.**

### Task 12: Final verification

- [ ] `pnpm -r typecheck && pnpm -r lint && pnpm -r test` (repo root) → green.
- [ ] `pnpm --filter @talentsouq/db-tests test:integration` → green.
- [ ] Switch a simulator build to Arabic and walk: role → sign-up (seeker and employer) → jobs list → job detail → applications → employer home → billing → notifications. No Latin text except brand names, user data and allowlisted examples.
- [ ] Report to Karam what is ready to commit, per task. Do not commit.

---

## Implementation notes (2026-09-30)

All tasks implemented on `feat/major-fixes` (local commits, not pushed). Checks:
shared 232, mobile 289, DB integration 64 (all green); lint and typecheck clean.

Deviations from the plan, and why:

- **formatDate** uses `Intl.DateTimeFormat` with explicit components. The
  plan's `toLocaleDateString(…, { dateStyle, timeStyle })` throws a TypeError
  whenever `timeStyle` is set.
- **Coverage test** is built on the TypeScript AST, not regexes. Beyond the
  plan it also fails on sentences glued from translated fragments, on
  `Alert.alert(…, e.message)` without translation, and on copy constants named
  `*_LABELS / *_STEPS / *_TIPS / *_FEATURES`. It reads zod messages and auth
  errors from the shared package. Dead keys are detected by literal presence.
  `DYNAMIC_KEYS` was not needed: seeded taxonomy (`taxonomy.ts`, pinned to
  the seed SQL), server notification titles and time keys are all visible.
- **Errors**: `UserError` + `errorText()` carry a key and variables from hooks to
  the screen; `quotaError()` replaces the English-built quota sentence.
- **Notification titles** are re-rendered by `notificationTitle()`, including
  the four that carry a value (`{company} invited you…`, match counts,
  `You're on {plan}`).
- **Task 7** also blocks `USE_BIOMETRIC` / `USE_FINGERPRINT` (unused).
  Storage permissions left for a device check (see docs/launch/app-size.md).
- **Task 8**: SDK 56 names the flag `enableMinifyInReleaseBuilds`. Baseline
  measured from production build #39 (94.1 MB AAB).
- **Task 10** found and closed an anonymous read of employer contact
  email/phone/licence (table-wide anon grant on employer_profiles); the admin
  career page moved to `public_career_page`. `public_jobs` gained `p_location`
  for the website's location field.
- Regenerating types changed one call: `useSkillMarket` omits `p_employer`
  instead of sending null (same default).
