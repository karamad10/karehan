# TalentSouq runbook

What to do when something goes wrong in production. Each section is a short
list of steps. Do them in order, then write one line in the Notion Tasks
database saying what happened and what you did.

**Where things live**

| Thing | Where |
|---|---|
| Admin site | https://admin.talentsouq.it.com (Vercel project `karehan-admin`) |
| Public website | https://talentsouq.it.com (repo `talentSouq`, Vercel) |
| Database, auth, edge functions | Supabase project `mosozzwqubqrbarrpijn` |
| Mobile app updates | Expo project `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`, channel `production` |
| Payments | Stripe |
| Email | Resend (domain talentsouq.it.com) |
| AI | Anthropic (matching text), Voyage (embeddings) |
| Alerts | Edge function `ops-alert`, run by the database every 10 min (jobs `ops-alert` and `ops-alert-daily`), sending email and ntfy push. Second look from outside: public repo `karamad10/talentsouq-monitor` (GitHub Actions, whenever GitHub starts it) |
| Failure log | Table `ops_events` (last 30 days); summary at the `ops-health` edge function |

**When an alert arrives**

1. The alert names the failing check. Match it to a section below.
2. To see what the edge functions logged: `select created_at, source, message, detail from ops_events order by id desc limit 20;`
3. "Jobs have no match data": run the backfill (section *AI costs* has the SQL pattern; the body is `{"backfill":true}` to `app.ai_embed_url`).
4. After fixing, the monitor sends a "Recovered" message within 10–20 minutes.
5. What is failing right now: `select * from ops_alert_state;`. When the check last ran: `select * from ops_alert_runs;`
6. To test that alerts arrive: `select public.invoke_ops_alert('test');` sends one email and one push.
7. "Sign-in, jobs and profile" signs in as `monitor@talentsouq.it.com`, a demo account that real employers can't see. If only this check fails, first compare its password in the function secrets (`MONITOR_EMAIL`, `MONITOR_PASSWORD`) with the owner's private login list. A new password goes in both places and in the secrets of the `talentsouq-monitor` repo. Never delete this account.

Supabase CLI commands below are run from the repo root. They need the project
to be linked (`npx -y supabase@2.116.0 link --project-ref mosozzwqubqrbarrpijn`).

---

## 1. Turn on maintenance mode

Use this when the app is broken for everyone and you need time to fix it. Users
see a "we'll be right back" screen instead of errors. The website shows a banner.

1. Admin site → **Health** → **Maintenance mode**.
2. Write a short message in English and Arabic (optional; there is a default).
3. Click **Turn maintenance on**. The app checks on launch and when it comes
   back to the foreground, so it takes effect within about a minute.
4. When fixed: **Turn maintenance off**. Users tap "Try again" or reopen the app.

If the admin site itself is down:

```
npx -y supabase@2.116.0 db query --linked "update app_settings set value = jsonb_set(value, '{enabled}', 'true') where key = 'maintenance';"
```

(`'false'` to turn it off again.) Every change is listed under **Health → Switch history**.

## 2. Force everyone to update the app

Use this when an old store build has a serious bug and a fixed build is
**already live in both stores**.

1. Check the fixed version is downloadable from the App Store and Google Play.
   Raising the minimum before that locks people out with nothing to install.
2. Admin site → **Health** → **App versions**. Set the minimum iOS and Android
   versions to the fixed build's version (app.json `version`, e.g. `1.0.1`).
3. **Save versions**. Older builds now show "Update required" with a store link.

To only nudge (users can skip), raise **latest** instead of **minimum**.

## 3. Roll back a bad OTA update

OTAs go out to 10% first (`scripts/ota.sh publish`). If crashes go up:

```
scripts/ota.sh rollback
```

- If the update was still at 10%, the rollout is cancelled.
- If it was already at 100%, the previous update is republished on top.

Phones pick up the change the next time the app starts. Check with
`scripts/ota.sh status`. As a last resort, send everyone back to the code that
shipped inside their store build:

```
cd apps/mobile && npx -y eas-cli@23.1.0 update:roll-back-to-embedded --channel production --non-interactive
```

## 4. Roll back the admin site or website

Vercel keeps every deployment. In the Vercel dashboard: project → **Deployments**
→ the last good one → **⋯ → Promote to Production** (instant). Then revert the
bad commit on `main` so the next push doesn't bring it back.

## 5. Undo a bad database migration

Migrations can't be "un-run" automatically. Write a new migration that reverses
the change, test it locally (`npx -y supabase@2.116.0 db reset --local`), and
deploy it with `scripts/deploy.sh`. If data was lost, see section 6.

If the app is broken meanwhile, turn on maintenance mode first (section 1).

## 6. Restore the database from a backup

Do this only if data is actually lost or corrupted. Turn on maintenance mode first.

- **Supabase's own backups:** Supabase dashboard → project → **Database →
  Backups**. What is available depends on the plan; restoring replaces the whole
  database and takes the project offline for a few minutes.
- **Our nightly backup on Karam's Mac (PR 11):** the restore steps are in
  `docs/launch-readiness/BACKUPS.md` once that is set up. Restore into the local
  stack first, check it, then copy back only what was lost.

## 7. A secret key has leaked

Signs: a key appears in a commit, a screenshot, a chat, or the secret-scan CI
job fails. Rotate first, investigate after. For each key: make a new one,
put it everywhere it is used, then delete the old one.

| Key | Make a new one in | Then update |
|---|---|---|
| Supabase service role / secret key | Supabase → Settings → API keys | Vercel `karehan-admin` env `SUPABASE_SERVICE_ROLE_KEY`; redeploy. Edge functions get it automatically. |
| Supabase anon / publishable key | Supabase → Settings → API keys | Vercel envs (admin and website), mobile EAS env `production`, then a store build or OTA |
| Stripe secret key | Stripe → Developers → API keys (roll) | `npx -y supabase@2.116.0 secrets set STRIPE_SECRET_KEY=...` |
| Stripe webhook secret | Stripe → Webhooks → endpoint → roll secret | `secrets set STRIPE_WEBHOOK_SECRET=...` |
| Resend API key | Resend → API keys | `secrets set RESEND_API_KEY=...` |
| Resend webhook secret | Resend → Webhooks | `secrets set RESEND_WEBHOOK_SECRET=...` |
| Anthropic key | console.anthropic.com → API keys | `secrets set ANTHROPIC_API_KEY=...` |
| Voyage key | Voyage dashboard → API keys | `secrets set VOYAGEAI_API_KEY=...` |
| Google Play service account | Google Cloud → IAM → service account → keys | replace `apps/mobile/google-play-service-account.json` (never committed) |

**Never** regenerate the Android upload keystore in EAS. It is tied to the Play
listing and can't be replaced from our side.

After rotating, check the provider's logs for use of the old key between the
leak and the rotation.

## 8. Stripe is down or payments fail

- Check https://status.stripe.com.
- Nothing to switch off: employers who can't pay keep their current plan; the
  webhook retries for 3 days once Stripe recovers.
- If our webhook is failing (Stripe → Webhooks shows errors), look at the
  `stripe-webhook` function logs in Supabase → Edge Functions → Logs.

## 9. Email is not arriving

- Check https://resend-status.com and the Resend dashboard → Emails for bounces.
- Sign-up and password emails come from Supabase Auth via Resend SMTP. If
  Resend is down, people can't confirm accounts; post a notice with maintenance
  mode's message if it lasts more than an hour.
- If the domain shows as unverified in Resend, a DNS record changed. Re-add the
  records Resend lists.

**Sign-in emails** (confirm, reset, invite) are sent by Supabase Auth through
Resend, not by our functions. Their texts live in `supabase/templates`; after a
change run `SUPABASE_ACCESS_TOKEN=… node scripts/push-auth-emails.mjs --apply`.
Production keeps the old text for some minutes. Merging alone changes nothing.

## 10. AI matching is failing or costs spike

- Admin site → **Costs** shows spend per day.
- Admin site → **Settings** → turn off **CV Match for job seekers** and
  **Quick Hire for employers** (both call the AI).
- Pause the weekly AI match job (it runs on a schedule, not from a switch):

  ```
  npx -y supabase@2.116.0 db query --linked "select cron.alter_job(jobid, active := false) from cron.job where jobname = 'ai-weekly-match';"
  ```

  `active := true` turns it back on.
- To stop **every** AI call at once, delete the key in the Anthropic or Voyage
  dashboard. AI features then return an error until a new
  key is set (section 7).
- Check the provider dashboards (Anthropic, Voyage) for the monthly spend limit.

## 11. The admin site or website is down

1. Check https://www.vercel-status.com and https://status.supabase.com.
2. Vercel dashboard → project → latest deployment → logs.
3. If the last deploy caused it, roll back (section 4).

## 12. Admin login: lost phone, new admin, change a role

The admin site asks for a password **and** a 6-digit code from an
authenticator app (Google Authenticator, Microsoft Authenticator, 1Password).

**A new admin's first sign-in** (5 minutes, computer plus phone)

1. Install an authenticator app on the phone.
2. On the computer, open `admin.talentsouq.it.com/reset-password`, type the
   admin email and press **Send link**. The email can land in Spam.
3. Open the link **in the same browser**, within 30 minutes. Choose a password
   used nowhere else.
4. Sign in with it, press **Show my QR code**, scan it with the authenticator
   app and type the 6 digits.

![Scan the QR code once](images/admin-scan-qr-code.png)

Every later sign-in asks for the password, then the current 6 digits:

![A code at every sign-in](images/admin-code.png)

**An admin forgot their password**

The emailed link alone can't change it once an authenticator is set up (on
purpose: a stolen mailbox must not open the admin site). Confirm by phone that
it's really them, remove their authenticator as described below, then they
follow "first sign-in" again.

**An admin lost their phone (or deleted the app)**

1. Supabase dashboard → Authentication → Users → find the admin → *Factors* →
   delete their authenticator. Or with SQL:
   `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'NAME@EXAMPLE.COM');`
2. Tell them to sign in again. The admin site shows "Protect your admin login"
   with a new QR code to scan.
3. Do this only after confirming it's really them (phone call). A reset with
   only an email request is how accounts get stolen.

**Add an admin**

1. Use an email that isn't already a TalentSouq account: one login is either an
   admin or a normal user. A `+admin` address (`name+admin@gmail.com`) arrives in
   the same inbox. Create it in Supabase (Authentication → Users → Add user, with
   a long random password nobody keeps), then:
   `update public.profiles set role = 'admin', admin_role = 'operations' where email = 'NAME@EXAMPLE.COM';`
   (run as the service role: Supabase SQL editor or `npx -y supabase@2 db query --linked`).
2. Send them the "first sign-in" steps above.

**Roles** (`profiles.admin_role`)

| Role | Can |
|---|---|
| `owner` | everything: app settings, maintenance mode, versions, announcements, testers, test data, running costs |
| `operations` | people, jobs, reports, skills (hide, suspend, verify, review) |
| `viewer` | open the moderation and insights pages, change nothing |

Change a role: `update public.profiles set admin_role = 'viewer' where email = 'NAME@EXAMPLE.COM';`
Remove an admin: set `role` back to `job_seeker` or `employer` and `admin_role = null`.

## 13. Who did this? (audit log)

Admin site → **Activity** (owners and operations admins): every suspension,
reactivation, role change, employer verification, job hidden or closed by us,
report decision, setting change, announcement, test-data purge, account
deletion and CV open, with who, when, IP and device. Filter by person, action
and dates; **Download CSV** for a complaint or a regulator.

- Rows can't be edited or deleted by anyone (database rule); they're kept 2
  years, then removed by the nightly `cleanup-audit-log` job.
- Admin-site actions are named because the site sends the admin's id with each
  write (`supabaseAdmin(admin.audit)`). A row with role `service` and no person
  means a write that didn't pass the admin: look for a new action missing it.
- SQL: `select at, actor_role, action, target_type, target_id, before, after from audit_log order by id desc limit 50;`

## 14. Uploads: why a file was removed (B4)

Every new or replaced file in `cvs`, `avatars`, `company-logos`, `company-media`
and `post-images` is checked by its bytes within a second
(`storage.objects` trigger → `check-upload` → `_shared/file-check.ts`).
Refused: wrong type for its name, Word/ODT macros or embedded objects, PDF
scripts/launch actions/attachments/passwords, RTF objects, binary "text",
non-pictures in picture buckets. The file is deleted and the owner gets an
`upload_rejected` notification with the reason in plain words.

- **"Why was my CV removed?"** `select verdict, reason, detail, checked_at from upload_checks where owner_id = '<user id>' order by checked_at desc;`
  The person can also see their own rows. Usual fix: "Print to PDF" and upload again.
- **A good file was refused (false alarm):** note the `reason`, fix the rule in
  `file-check.ts` with a test, deploy `check-upload`, `cv-access`, `cv-import`, `cv-match`.
- **Virus scanner:** off. To switch on, follow `tools/clamav-scanner/README.md`
  (≈ €5/month server, then two Supabase secrets).

## 15. Privacy step 2: switch-on, Monday 28 December 2026

After this, a signed-in person can't read any job seeker's email, phone, birth
date or CV path directly. Employers still see the contact details of people who
applied to them, through a checked function.

**Go or wait.** `scripts/privacy-step-2.sh check` counts the people who opened
the app since 23 December. GO when at least 5 have, and at most 1 in 10 of them
is on an old version. WAIT means check again on 30 December and 2 January. On
4 January, apply it whatever the count says: anyone still behind hasn't been
using the app, and it updates itself when it next opens.

**Steps** (about 30 minutes, on Karam's Mac, in the morning)

1. Last night's backup passed: `~/TalentSouqBackups/last-good-backup` shows today's date.
   It runs on the Mac at 03:30 and needs Docker Desktop open that night.
2. `git checkout feat/privacy-step-2 && git pull && git merge origin/main`, push, all checks green.
3. `scripts/privacy-step-2.sh apply`: it repeats the check, shows a dry run (only
   `20261228090000_private_contact_columns_locked.sql` may be listed), asks, applies and verifies.
4. `npx -y supabase@2.116.0 db advisors --linked --type all --level error --fail-on error`
5. Phone checks, on an updated app:
   - Seeker: Profile opens; Edit details shows the phone and birth date; change the phone, save, reopen; the CV opens.
   - Employer: an applicant's profile shows their contact details; the CV opens;
     candidate search works with an age filter; publish a post.
   - Admin site: Users shows email addresses.
6. Mark the pull request ready and merge it. Look at the error alerts again after an hour and in the evening.

**Undo** if a phone check fails or people report errors: `scripts/privacy-step-2.sh rollback`.
It takes effect at once and needs no app update. If the pull request is already
merged, add the same `grant` as a new migration, so a rebuilt database matches.

**What someone on an old version sees:** their profile screen shows an error.
Fix: close the app fully and open it again on a good connection.

## 16. The database is busy: make it bigger, and smaller again

The monitor alerts when the database has been 70% busy for 5 minutes or has less
than 10% memory free. We stay on the smallest size until that happens. Supabase
bills by the hour, so a bigger size costs money only while it is on.

1. `scripts/db-size.sh status` shows the size, how busy it is and the prices.
2. Still busy? Turn on maintenance mode (section 1), then `scripts/db-size.sh set large`.
   The app is offline for about 2 minutes.
3. `status` shows the new size: turn maintenance mode off.
4. Under 20% busy for a few days, also at peak time: `scripts/db-size.sh set micro`, at night.

Before something that brings many people at once (a launch post, an ad campaign),
go to `large` the evening before. Changing size in the middle of a rush means
2 minutes offline at the worst moment.

It doesn't switch by itself on purpose: every change is a short outage and a
change to the bill.
