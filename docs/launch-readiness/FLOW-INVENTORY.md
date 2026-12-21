# Flow inventory

Every user-facing flow in TalentSouq, and the test layer that covers it. Built on 21 Dec 2026 from the code: 87 app screens, 23 admin pages and routes, 23 edge functions and the website.

**Layers:**
- **DB:** database and security tests
- **FN:** edge function contract tests
- **PW:** Playwright (admin site, website)
- **MA:** Maestro (phone app)
- **MON:** production monitor
- **MAN:** manual release checklist (only where automation can't reach)

PR 8 turns this list into `flow-inventory.yml`. CI then fails if a screen, page, function or table exists without an entry and a test.

## Phone app: account and access

| ID | Flow | Screens | Layers |
| --- | --- | --- | --- |
| A1 | Sign up with email and password, choose role | `(auth)/sign-up`, `(auth)/role` | MA, DB |
| A2 | Verify email (link from the email) | `(verify)/verify-email` | MA (reads Mailpit), DB |
| A3 | Log in, log out, wrong password | `(auth)/login` | MA, MON |
| A4 | Forgot password, set new password from the email link | `(auth)/forgot-password`, `(auth)/set-new-password` | MA (Mailpit) |
| A5 | Google and Apple sign-in | `(auth)/login` | Unit tests plus MAN (Google blocks automated logins) |
| A6 | Suspended account is locked out, sees the suspended screen | `(suspended)/index` | MA, DB |
| A7 | Maintenance screen (new, PR 3) | root gate | MA, DB (`app-status.integration.test.ts`), PW (`app-switches.spec.ts`), unit (`AppStatusGate.test.tsx`) |
| A8 | Update required, update available (new, PR 3) | root gate | MA, DB (`app-status.integration.test.ts`), unit (`app-status.test.ts`, `AppStatusGate.test.tsx`) |
| A9 | Deep links open the right screen (job, invite, password reset) | `+not-found`, `_layout` | MA, PW (link files) |
| A10 | Delete account (store requirement) | profile settings | MA, DB |
| A11 | Arabic and right-to-left layout on key screens | all | MA |

## Phone app: job seeker

| ID | Flow | Screens | Layers |
| --- | --- | --- | --- |
| S1 | First-time profile setup | `(seeker)/profile-setup` | MA, DB |
| S2 | Edit profile sections: about, details, education, experience, links, skills | `p-about`, `p-details`, `p-education`, `p-experience`, `p-links`, `p-skills`, `profile` | MA, DB |
| S3 | Import a CV (AI parse), preview, view | `cv-import`, `cv-preview`, `cv-view` | MA (AI mocked), FN `cv-import` |
| S4 | CV match against a job | `cv-match` | MA, FN `cv-match` |
| S5 | Home, recommended jobs | `home` | MA |
| S6 | Search jobs, filters | `jobs`, `job-filters` | MA, DB |
| S7 | Job detail, save, apply (Easy Apply) | `job-detail`, `apply` | MA, DB, PW (public job page) |
| S8 | My applications and status changes | `applications` | MA, DB |
| S9 | AI matches and companion setup | `matches`, `companion-setup` | MA, FN `ai-run-match`, `ai-weekly-match` |
| S10 | Invitations from employers (accept or decline) | `invites` | MA, DB |
| S11 | Feed and my posts (create, view) | `feed`, `my-posts` | MA, DB |
| S12 | Follow and unfollow, follows list, view a user | `follows-list`, `user` | MA, DB |
| S13 | Messages: list, thread, send, realtime receive | `messages`, `message-thread` | MA, DB |
| S14 | Notifications and notification settings, email preferences | `notifications`, `notification-settings` | MA, DB, FN `email-unsubscribe` |
| S15 | Block and unblock, report a user or content | `blocked-users`, safety menu | MA, DB |
| S16 | About screen, privacy and terms links | `about` | MA, PW |
| S17 | Daily job match email (opt-in, unsubscribe, never repeats, kill switch) | email | FN `job-match-email`, DB, MAN (inbox look) |

## Phone app: employer

| ID | Flow | Screens | Layers |
| --- | --- | --- | --- |
| E1 | Company setup and company profile sections | `company-setup`, `c-about`, `c-contact`, `c-details`, `profile` | MA, DB |
| E2 | Employer branding (careers page) | `branding` | MA, PW (careers page) |
| E3 | Members and permissions, invite a teammate | `members` | MA, DB, PW (invite page) |
| E4 | Post a job (AI assist), edit, pause, close | `post-job`, `jobs` | MA, FN `ai-embed-job`, `ai-recruiter-assist` |
| E5 | Applicants per job, all applicants, applicant detail, CV access | `job-applicants`, `applicants`, `applicant` | MA, DB, FN `cv-access` |
| E6 | Pipeline (ATS) stages | `ats` | MA, DB |
| E7 | CV folders and saved searches | `folders` | MA, DB |
| E8 | Interviews: schedule, feedback, seeker is notified | `interviews` | MA, DB |
| E9 | Assessments | `assessments` | MA, DB |
| E10 | Find candidates, filters | `find-candidates`, `candidate-filters` | MA, DB |
| E11 | AI matches, companion setup | `matches`, `companion-setup` | MA, FN `ai-run-match` |
| E12 | Quick hire | `quick-hire` | MA, FN `quick-hire` |
| E13 | AI response manager (Premium) | `response-manager` | MA, FN `ai-response-manager` |
| E14 | Command center (action grid, arrange) | `command-center` | MA |
| E15 | Subscription, credits, top-up, billing portal, cancel, upgrade | `credits`, `billing` | MA (stripe-mock), FN `create-checkout-session`, `create-topup-session`, `create-portal-session`, `cancel-subscription`, `upgrade-subscription`, `stripe-webhook` |
| E16 | Home dashboard | `home` | MA |
| E17 | Feed, my posts, follows, view a user | `feed`, `my-posts`, `follows-list`, `user` | MA, DB |
| E18 | Messages | `messages`, `message-thread` | MA, DB |
| E19 | Notifications and settings | `notifications`, `notification-settings` | MA, DB |
| E20 | Blocked users, report | `blocked-users` | MA, DB |
| E21 | About | `about` | MA |

## Admin site (karehan-admin.vercel.app)

| ID | Flow | Pages | Layers |
| --- | --- | --- | --- |
| AD1 | Login, wrong login, non-admin refused, sign out | `login`, `auth/callback` | PW, MON |
| AD2 | Overview numbers | `(dashboard)/` | PW |
| AD3 | Analytics | `analytics` | PW |
| AD4 | Users: search, filter, suspend, restore | `users` | PW, DB |
| AD5 | Jobs: search, hide, restore | `jobs` | PW, DB |
| AD6 | Reports (24-hour moderation) | `reports` | PW, DB |
| AD7 | Content: categories, custom skills review | `content` | PW, DB |
| AD8 | Broadcasts | `broadcasts` | PW, FN `send-push` |
| AD9 | Health page plus maintenance and version switches (PR 3) | `health` | PW (`app-switches.spec.ts`), DB (audit trail) |
| AD10 | Testers | `testers` | PW, DB |
| AD11 | Test data clean-up | `test-data` | PW, DB |
| AD12 | Employer console: companies, people, recruiters | `employer`, `employer/companies`, `employer/people`, `employer/recruiters` | PW, DB |
| AD13 | Public careers page, public job page | `careers/[slug]`, `jobs/[id]` | PW, MON |
| AD14 | Team invite, set password, reset password | `invite`, `set-password`, `reset-password` | PW |
| AD15 | Billing return page | `billing/return` | PW |
| AD16 | Privacy and terms pages | `privacy`, `terms` | PW, MON |

## Website (talentsouq, separate repo)

| ID | Flow | Layers |
| --- | --- | --- |
| W1 | Every page loads in English and Arabic, no console errors | PW |
| W2 | Links (internal and external), store badges | PW |
| W3 | `apple-app-site-association` and `assetlinks.json` served correctly | PW, MON |
| W4 | Privacy, terms, account deletion page (Google requires a deletion URL) | PW, MON |
| W5 | Security headers, 404 page | PW |
| W6 | Maintenance banner (PR 3) | PW |

## Edge functions (covered: `supabase/tests/functions/<name>.contract.test.ts`, PR 4)

Every file checks who may call the function (no token, forged service token, anon, wrong kind of user), that bad input is a 4xx and never a crash, and a happy path against the mocks where one exists without real payments.

| Function | What it does | Extra checks |
| --- | --- | --- |
| `ai-embed-job` | Embeds a job for matching | AI mocked |
| `ai-parse-intent` | Parses a search into filters | AI mocked, quota |
| `ai-profile-assist` | Writes profile text | AI mocked, quota |
| `ai-recruiter-assist` | Writes job text | AI mocked, quota |
| `ai-response-manager` | Auto-replies (Premium) | Premium only |
| `ai-run-match` | Runs matching | Flag `ai_match_enabled` |
| `ai-weekly-match` | Weekly matching (cron) | Secret key only |
| `cv-import` | Parses an uploaded CV | Size and type limits |
| `cv-match` | Scores a CV against a job | Flag `cv_match_enabled` |
| `cv-access` | Signed CV link | Only the job's employer |
| `quick-hire` | Quick hire | Flag `quick_hire_enabled` |
| `job-match-email` | Daily match emails | Kill switch, no repeats, test mode |
| `job-news` | Job news | |
| `send-email` | Sends email | Secret key only |
| `send-push` | Sends push | Secret key only |
| `email-unsubscribe` | Unsubscribe link | Token check |
| `resend-webhook` | Bounces, complaints | Signature check |
| `create-checkout-session` | Stripe checkout | Employer only |
| `create-topup-session` | Credit top-up | Employer only |
| `create-portal-session` | Billing portal | Own company only |
| `cancel-subscription` | Cancel | Own company only |
| `upgrade-subscription` | Upgrade | Own company only |
| `stripe-webhook` | Payment events | Signature check, idempotent |

## Database and security (PR 4)

- Row-level security matrix for **every** public table, discovered from the database. A new table with no rules fails the test. Covered: `rls-matrix.integration.test.ts` (rules in `rls-matrix.ts`).
- Personal and secret columns readable by anyone but their owner. Covered: same test; known exposures listed in `SENSITIVE_EXPOSED` (seeker email, phone, date of birth and CV path visible to any employer; fix follows PR 4).
- Storage buckets: CVs private, logos public, only owners write. Covered: `storage.integration.test.ts`.
- `is_test_data` and `is_demo` accounts never get emails, never show in stats, and are never visible to real users.
- Scheduled jobs (pg_cron) and their kill switches.
