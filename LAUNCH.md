# What is left before launch

Re-verified 22 Sep 2026 against the live domain, the production Supabase
project, the deployed Edge Functions, Resend, EAS, and DNS. Every claim below
was checked, not copied from an older doc. Where I could not check something
(Stripe dashboard, Play Console, App Store Connect) it says so.

**If you want the short version, read `DO-THIS.md` instead.** This file is the
detail behind it.

---

## Already true — do not redo these

Verified today, all previously listed as outstanding:

- **`talentsouq.it.com` serves HTTPS.** `/`, `/privacy`, `/terms`,
  `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`
  all return `200`. The old docs saying HTTPS times out are out of date.
- **The `cvs` storage bucket exists and is private.** (5 buckets total.)
- **Outbound email is configured.** SPF, DMARC and the Resend/SES records are
  published on `talentsouq.it.com`.
- **App icons are real and correctly sized** — 1024×1024, and the generated iOS
  icon has no alpha channel, so it will not be rejected.
- **Dev-only surfaces are properly gated.** The quick-login chips and prefilled
  test credentials are behind `__DEV__` and cannot ship.
- **Migrations are safe to apply.** All 99 replay from empty, 48/48 DB
  integration tests pass, `db advisors` finds no errors, and local and remote
  migration history have no drift.
- **The auth redirect URLs are already set.** `talentsouq://verify-email`,
  `talentsouq://set-new-password` and `talentsouq://billing` are all in the
  allow-list, along with a `talentsouq://**` wildcard. Email confirmation is
  required (`mailer_autoconfirm` off) and the OTP is 6 digits, which is what the
  app expects.

---

## Who does what

Most of this list is mine to run, not yours. With the access I already have
(Supabase CLI + Management API, Vercel, EAS):

- **Done, 22 Sep:** 1 (Edge Functions — all 17 live), 2 (migrations — production
  is current through `20260922094000`).
- **I can do, but need one thing from you first:** 3 — say the word, it deletes
  158 users and 452 jobs from production; 10 — a Sentry DSN; 8 — the Play
  fingerprint; 12 — the Apple credentials.
- **I can do once the Stripe connector is live:** 4, 5, and as much of 6 as the
  API allows.
- **Yours, and only takes a minute:** 9 — the email key and the push settings.
  Writing to the secret store is outside what I am permitted to do here, so
  these three values are yours to paste. Everything about email is otherwise
  ready: the Resend domain is verified and sending is enabled.
- **Already done, needs your `git push`:** 7.
- **Only you:** DNS or a mailbox (11), Apple push key (13), the store consoles
  (14, 15), a real device (16), and the pricing decisions at the end.

---

# Blockers

## 1. Deploy the Edge Functions (done 22 Sep — keep for the next change)

**Done — you deployed these on 22 Sep, and all 17 are live.** I redeployed
`cv-access`, `ai-response-manager`, `ai-recruiter-assist` and `ai-run-match`
after changing them today. Keep this section: **`pnpm deploy` does not deploy
Edge Functions at all** — it applies migrations and queues store builds — so
every future function change needs the command at the end of this section.

What was missing, and why four of them broke the app as shipped:

| Function | What breaks without it |
|---|---|
| `cv-access` | "View CV" in candidate search — fails |
| `upgrade-subscription` | Upgrading a plan — fails |
| `cancel-subscription` | Ending a subscription — fails |
| `job-news` | The news strip on the home feed — fails |
| `ai-response-manager` | Premium AI replies (new) |
| `create-topup-session` | Credit top-ups (new) |

```bash
pnpm dlx supabase@2.116.0 functions deploy \
  cv-access upgrade-subscription cancel-subscription job-news \
  ai-response-manager create-topup-session \
  --project-ref mosozzwqubqrbarrpijn
```

Also redeploy the three that changed in this branch:

```bash
pnpm dlx supabase@2.116.0 functions deploy \
  create-checkout-session create-portal-session stripe-webhook \
  --project-ref mosozzwqubqrbarrpijn
```

Verify: `pnpm dlx supabase@2.116.0 functions list --project-ref mosozzwqubqrbarrpijn`
should show 17.

## 2. Apply the pending migrations

**Done — 22 Sep.** Production is up to date through
`20260922094000_org_invite_notification`, including the five from today (Word
CVs, automatic acknowledgements, kept AI drafts, the employer matching
fallback, invite notifications). Keep this section for the next batch; the
commands below are the ones to use.

It covered the six subscription-bundle migrations from 16 Sep (never deployed),
four from 21 Sep, and five from 22 Sep. The last one, `public_job_page`, is what
makes shared job links resolve for a signed-out visitor — every read policy on
`jobs` is granted to `authenticated`, so the public site was querying a table it
could not see. It adds a `public_job(uuid)` function returning one active job
and a whitelist of columns, rather than opening the table to anonymous
scraping.

**Do not run `pnpm deploy` for this** — that script also queues production store
builds with auto-submit. Database only:

```bash
DEPLOY_DRY_RUN=1 pnpm deploy          # runs every check, applies nothing
pnpm dlx supabase@2.116.0 db push --linked --include-all --yes --skip-vault
```

Nothing breaks for existing accounts: quota counters start at zero on the day
you deploy, they are not backfilled, and no current row violates a new
constraint (checked against live data).

## 3. Purge the seed data from production

**Almost everything in the live database is seed data.** The public job board
shows **455 jobs, of which 7 are real**.

Re-counted on production, 22 Sep:

| | Total | Seeded |
|---|---|---|
| Users | 209 | **158** |
| Jobs | 460 | **452** |
| Applications | 1,755 | **1,746** |
| Posts | 101 | **80** |
| Live "paid" subscriptions | 30 | **30** |

The number that matters: the public job board currently shows **457 jobs, of
which 7 are real**. Launching on top of that is a worse problem than any bug on
this list, and App reviewers will see it too.

The data is flagged and self-destructs: it expires **30 Sep 2026** and a
`pg_cron` job (`cleanup-expired-test-data`, 03:17 UTC daily) deletes it. So:

- **Launching after 1 Oct:** it clears itself. Confirm with the query below.
- **Launching before then:** force it early —
  ```sql
  update public.profiles set test_data_expires_at = now() where is_test_data;
  update public.jobs     set test_data_expires_at = now() where is_test_data;
  select public.cleanup_expired_test_data();
  ```

Two things the sweep will **not** catch, because they are not flagged:

- the account `employer-001@talentsouq.test`
- 9 jobs with no test flag (check whether they are yours before deleting)

Confirm afterwards:

```sql
select count(*) filter (where is_test_data) as test_users, count(*) as users from public.profiles;
select count(*) from public.jobs where is_test_data;
```

## 4. Stripe — create the four bundle prices and set the secrets

Verified: the only Stripe price secrets on the project are the legacy
`STRIPE_PRICE_PRO_MONTHLY` / `_YEARLY`. Checkout throws
`missing Stripe price secret` until the four below exist.

In Stripe → Products, one product, **four recurring prices**:

| Price | Interval |
|---|---|
| Basic upfront | **year** |
| Basic installments | **month** (annual ÷ 12) |
| Premium upfront | **year** |
| Premium installments | **month** (annual ÷ 12) |

```bash
pnpm dlx supabase@2.116.0 secrets set \
  STRIPE_PRICE_BASIC_UPFRONT=price_xxx \
  STRIPE_PRICE_BASIC_INSTALLMENTS=price_xxx \
  STRIPE_PRICE_PREMIUM_UPFRONT=price_xxx \
  STRIPE_PRICE_PREMIUM_INSTALLMENTS=price_xxx \
  --project-ref mosozzwqubqrbarrpijn
```

## 5. Stripe — turn off cancellation in the Customer Portal

Both bundles are a fixed 12-month commitment. The portal would let a customer
cancel at the next monthly invoice and walk away in month two.

Stripe → Settings → Billing → Customer portal → **turn OFF "Cancel
subscriptions"**. Leave payment method and invoice history on. The app's own
"End subscription" honours the term correctly.

## 6. Stripe — switch to live mode

I cannot see your Stripe dashboard. The repo's own notes say the integration is
test-mode, and the 30 subscriptions in the database are seeded, so treat this as
outstanding until you have confirmed otherwise.

Going live means, in this order:

1. Recreate the products and prices in **live** mode (test prices do not carry over).
2. Create a **live** webhook endpoint pointing at
   `https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/stripe-webhook`,
   subscribing to `checkout.session.completed`,
   `customer.subscription.created|updated|deleted` and `invoice.payment_failed`.
3. Reset the secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and the four
   price ids from step 4.

## 7. Push `~/Desktop/TalentSouq-ui` — the site that serves talentsouq.it.com

`talentsouq.it.com` is **not** this repo. It is the Vercel project
`talent-souq-ui`, built from `~/Desktop/TalentSouq-ui`
(github.com/karamad10/talentSouq). `apps/admin` here deploys to
`karehan-admin.vercel.app` and owns no domain.

**I have made the changes there. It typechecks, lints, builds, and its 43 tests
pass.** Two things went in:

- **`/billing/return`** — the https page Stripe returns to, which hands the
  customer back to `talentsouq://billing`. Without it checkout could not open at
  all, because Stripe rejects an app scheme as a return URL.
- **Real job pages.** `/jobs/<uuid>` served a 404 body for every link the mobile
  app shares, because the site only knew its own curated demo listings. It now
  falls back to the live database through the new `public_job` function (step 2
  — the two ship together).

Push that repo and Vercel deploys it.

Still open there, and a decision rather than a fix: **employer career pages**.
The mobile app tells employers their page lives at
`talentsouq.it.com/careers/<slug>`, and no such route exists — the site's
`/companies/<slug>` is curated demo content, not employer data. Either that repo
grows a real `/careers/[slug]` (same pattern as the job page), or the app stops
advertising the URL. Tell me which and I will do it.

## 8. Fill in the Play app-signing SHA-256

Verified: the live `assetlinks.json` still contains the literal string
`REPLACE_WITH_PLAY_APP_SIGNING_SHA256`, so Android App Links verification fails
and `https://talentsouq.it.com/jobs/...` opens the browser, not the app.

Play Console → your app → Setup → App signing → copy the **SHA-256** of the app
signing certificate. It goes in
`~/Desktop/TalentSouq-ui/apps/web/public/.well-known/assetlinks.json` — the copy
the live domain serves. (The identical file in this repo is not the live one.)

**Paste me the fingerprint and I will make the edit.**

## 9. Set the push-delivery database settings, and fix the email key

**The email key in production is the documentation's placeholder text.**
`vault` holds `app.send_email_key` = the literal string `<service-role key>`,
18 characters, which is why every invitation email and every
application-confirmation email since 30 August was answered by the API gateway
with `401 UNAUTHORIZED_INVALID_JWT_FORMAT` (see `net._http_response`). The
Resend domain is verified and sending is enabled, so this one value is the only
thing between you and working email.

I could not set this myself — writing to the secret store is outside what I am
allowed to do here. Both commands need your service-role key
(Supabase → Settings → API):

```bash
# 1. The shared secrets the triggers send. AI_ACK_SECRET is new: it is what the
#    automatic-acknowledgement trigger proves itself with.
pnpm dlx supabase@2.116.0 secrets set --project-ref mosozzwqubqrbarrpijn \
  SEND_EMAIL_SECRET=<service-role key> \
  AI_ACK_SECRET=<service-role key>
```

```sql
-- 2. Supabase → SQL editor. The same value, where the triggers read it.
select vault.update_secret(id, '<service-role key>')
  from vault.secrets where name = 'app.send_email_key';

-- The automatic acknowledgement path (new). Until these exist the trigger is a
-- no-op and "Send acknowledgements automatically" does nothing.
select vault.create_secret(
  'https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/ai-response-manager',
  'app.ai_ack_url');
select vault.create_secret('<service-role key>', 'app.ai_ack_key');
```

Then push. **`SEND_PUSH_SECRET` no longer matters** — it is the reason push had
never once worked. It was set in June, `app.send_push_key` in September, the two
never matched, and every delivery was a silent 401 that nothing read. A secret
that two places must set identically by hand will drift, so it is gone:
`send-push` now authorises the caller by its service-role token, which the
platform supplies and nobody has to maintain.

The same `if (secret && ...)` guard was in `send-email`, `ai-weekly-match` and
`ai-embed-job`, and it **fails open** — with the variable unset the check is not
merely weak, it is absent. `AI_MATCH_SECRET` was never set, so any signed-in
account could run the whole-platform weekly matcher on demand. All four now use
`isServiceRoleRequest()` and fail closed.

⚠ **Not `alter database ... set`.** That is what this step used to say and it
cannot work: hosted Supabase refuses it with `42501: permission denied to set
parameter`, because the `postgres` role is not superuser. Everything goes in
Vault. `invoke_send_push` and `email_application_submitted` were still reading
the GUCs directly — migration `20260922095000_push_and_email_via_vault.sql`
moves both onto `public.app_setting()`, which reads Vault and falls back to a
GUC. Without it the application-confirmation email would still have been dead
after the key above was fixed.

```sql
select vault.create_secret(
  'https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/send-push',
  'app.send_push_url');
select vault.create_secret('<service-role key>', 'app.send_push_key');
```

Confirm: `select name from vault.secrets order by name;` and
`select left(decrypted_secret, 6) from vault.decrypted_secrets where name = 'app.send_email_key';`
— if that prints `<servi` it is still the placeholder.

## 10. Give the app a crash reporter

Verified: the EAS **production** environment contains only
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Sentry is wired
into the app but disabled without a DSN, so you would ship with no crash
reporting on day one.

```bash
cd apps/mobile
pnpm dlx eas-cli@23.1.0 env:set production \
  --name EXPO_PUBLIC_SENTRY_DSN \
  --value "https://...@....ingest.sentry.io/..." \
  --visibility plaintext --non-interactive
```

(`env:create` still works but prints a deprecation notice.) **Create the Sentry
project and paste me the DSN and I will set it.**

## 11. Get an inbox that actually receives mail

Verified: **neither `talentsouq.it.com` nor `talentsouq.com` has an MX record**,
so no address at either domain can receive email. The privacy policy and terms
used to publish `privacy@talentsouq.com` — a domain the company does not own.
Every published address in both repos now uses the owned domain
(`privacy@`, `hello@`, `accounts@talentsouq.it.com`, report RPT-2026-014 §6), so
what is left is the MX records and the three mailboxes (see `TODO-AGENCY-REPORT.md`).

`docs/legal/privacy-policy.md` still carries template text from another
platform (India's IT Act, `trust.talentsouq.com`). It needs the lawyer review
listed in the TODO; do not publish it as it stands.

Both stores require a working privacy/support contact, and it is the address a
regulator or a user writes to.

Pick one:

- Add MX records for `talentsouq.it.com` (Google Workspace, Zoho, or a
  forwarder) and create `privacy@`, `hello@` and `accounts@`; **or**
- Change the published address to one you already read, in
  `apps/admin/app/privacy/page.tsx`, `apps/admin/app/terms/page.tsx`,
  `docs/legal/*.md`, `apps/mobile/src/about/AboutScreen.tsx` and
  `apps/mobile/src/lib/links.ts` (`ACCOUNT_MANAGER_EMAIL`).

## 12. Sign in with Apple — likely App Store rejection without it

Verified two ways: no Apple button is rendered anywhere in the app (it was
removed on 30 Aug as dead UI), and the Supabase project has
`external_apple_enabled: false`.

The app offers **Google** sign-in. App Store Review Guideline 4.8 requires an
equivalent privacy-preserving option — Sign in with Apple — whenever a
third-party login is offered. As it stands this is a rejection risk on
submission.

Most of the work is already done: `expo-apple-authentication` is installed,
`usesAppleSignIn` is set, and `AuthProvider` has the full native Apple flow
(nonce, name capture, role assignment). What is missing is the provider
configuration and the button.

Two steps, in this order:

1. Apple Developer → create a Services ID and a Sign in with Apple key.
2. Enable the Apple provider in Supabase with those values, then add the button.

**Give me the Services ID, Team ID, Key ID and the `.p8` key and I can do both**
— the Supabase side through the Management API, the button in code.

## 13. Apple push credentials

EAS → Credentials → iOS → push key: upload or let EAS generate an APNs key.
Push will not deliver on TestFlight or the App Store without it. (Not checkable
from here.)

## 14. Store content and assets

**Play Console:** Data safety (`docs/launch/play-data-safety.md`), content
rating, target audience, ads declaration, privacy policy URL, app access
credentials, screenshots, 1024×500 feature graphic. Then **promote from the
`internal` track** — `eas.json` submits there by default.

**App Store Connect:** metadata (`docs/launch/store-listing.md`), privacy
nutrition label (`docs/launch/apple-app-privacy.md`), age rating, 6.7" and 6.5"
screenshots, support URL, demo credentials.

The app icon and adaptive icon in the repo are final. The **feature graphic and
screenshots** are the ones still to export.

## 15. Create the reviewer accounts

One seeker, one employer, one admin, on real addresses — not the seeded
`@talentsouq.test` ones, which are about to be deleted. Both stores need
credentials a reviewer can sign in with.

## 16. Test on a real device

A preview build, not Expo Go:

- Sign up → code arrives → enter it → land in the app. Then resend a code.
- Forgot password → email link → set new password.
- Seeker: profile, CV upload, search, apply.
- Employer: post a job, review an applicant, message them, open a CV.
- **Two seats:** invite an admin and a recruiter, sign in as each. Both must see
  the company's jobs, pipeline, interviews and plan. Only owner/admin see the
  billing buttons.
- Checkout with `4242 4242 4242 4242` → returns to the app → plan updates.
- Tap a `https://talentsouq.it.com/jobs/...` link on **both** platforms — it
  should open the app, not the browser (needs steps 7, 8 and a rebuild).
- Sign in with Apple on iOS (step 12).
- A push notification arrives (needs steps 9 and 13).
- Delete account.

## 17. Ship

```bash
pnpm deploy     # applies migrations, then queues BOTH builds with auto-submit
```

Or by hand:

```bash
cd apps/mobile
pnpm dlx eas-cli build --platform android --profile production --wait
pnpm dlx eas-cli submit --platform android --profile production --latest --wait
pnpm dlx eas-cli build --platform ios --profile production --wait
pnpm dlx eas-cli submit --platform ios --profile production --latest --wait
```

🚨 **Never regenerate the Android keystore.** Play requires upload key
`SHA1: 5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6`. Do not
change `owner`/`slug` in `app.json`. Verify before upload:

```bash
keytool -printcert -jarfile <file>.aab | grep SHA1
```

---

# Optional: the independent-recruiter tier

Built and hidden. Nothing happens if you skip it. To launch it you need three
monthly prices and three one-time prices in Stripe:

| Secret | Type | Suggested |
|---|---|---|
| `STRIPE_PRICE_SOLO_STARTER` | recurring, month | AED 299 |
| `STRIPE_PRICE_SOLO_GROWTH` | recurring, month | AED 699 |
| `STRIPE_PRICE_SOLO_PRO` | recurring, month | AED 1,299 |
| `STRIPE_PRICE_TOPUP_SEARCH_25` | one-time | 25 extra searches |
| `STRIPE_PRICE_TOPUP_UNLOCK_25` | one-time | 25 extra unlocks |
| `STRIPE_PRICE_TOPUP_DOWNLOAD_25` | one-time | 25 extra CV downloads |

Then reveal it in the app:

```bash
cd apps/mobile
pnpm dlx eas-cli@23.1.0 env:set production \
  --name EXPO_PUBLIC_SOLO_TIER --value 1 \
  --visibility plaintext --non-interactive
```

---

# Decisions only you can make

Most of these are live data — an `UPDATE`, no deploy. The ones marked *(code)*
are constants in the app and need a rebuild, and prices are charged from Stripe.

⚠ **The plans screen now shows prices.** They are display copy in
`packages/shared/src/pricing.ts` — nothing is charged from them — but a figure
there that does not match the Stripe price you create is a number a buyer will
have seen before checkout contradicts it. Set the Stripe prices, then make that
file agree. Basic and Premium are placeholders (AED 1,499/mo, 14,990/yr and
2,999/mo, 29,990/yr); the three solo figures come from the scope document.

| Decision | Where | Current |
|---|---|---|
| Basic/Premium prices | Stripe (+ `pricing.ts` *(code)*) | not set; app shows 1,499 / 2,999 per month |
| Basic CV-summary allowance ("limited" in the spec) | `credit_plan_allowances` | 200/month |
| Does Basic include AI? | `credit_plan_allowances` | yes, 25/month |
| Assessment allowances | `credit_plan_allowances` | Basic 50, Premium 200 per month |
| Freelance prices and allowances | Stripe / `credit_plan_allowances` / `pricing.ts` | 299/699/1,299; 20/60/unlimited searches |
| Credit cost per action | `credit_plan_allowances` | 1 search = 1, 1 unlock = 1, 1 download = 1 |
| Top-up pack size *(code)* | `packages/shared/src/credits.ts` | 25 per pack |
| Account manager address *(code)* | `apps/mobile/src/lib/links.ts` | `accounts@talentsouq.it.com` (no inbox — see step 11) |
| Branding free period | `employer_branding_grants` | 12 months from account creation |

```sql
-- example
update public.credit_plan_allowances set total = 500
 where plan = 'basic' and credit_type = 'cv_summary';
```

---

# Code changes on this branch that need a rebuild

- **iOS universal links were never enabled.** `ios.associatedDomains` was absent
  from `app.json`, so the live AASA file did nothing and job links opened Safari.
  Fixed — it needs a new build to take effect.
- Stripe return URLs now go through `https://talentsouq.it.com/billing/return`
  instead of an app scheme, which Stripe rejects outright. Checkout could not
  have opened before this.
- Invited teammates (seats 2–4) saw an empty app and a "Free" plan; all employer
  data and billing is now organization-scoped.
- Candidate search charged one CV-search credit **per keystroke**.
- Email verification: the resend button was unreachable after sign-up, and codes
  from "resend" were rejected as invalid.
- Unread messages were uncountable: the header badge compared a Postgres
  timestamp (`+00:00`) against a JS one (`Z`) as strings, so threads stayed
  unread after being opened, and the inbox showed no unread marker at all to
  check the number against. Both fixed.
- The About hero shipped a 940-byte vertical gradient in place of the skyline,
  and picked its light/dark art from the **OS** scheme while taking its text
  colour from the **app** theme — a dark band behind dark text. The artwork is
  now drawn (`src/about/SkylineArt.tsx`) and follows the app theme only.
- The plans screen showed six tiers and no prices. It now shows the amount, the
  upfront saving, and what each tier does *not* include — see the pricing
  warning above.
- Employer home: a Command center card leads the rail and opens a screen with
  every action in the app on one grid, grouped, and editable — a tile can be
  hidden per device (except Plans & billing).
- CVs may be Word documents. PDF-only was the rule in the picker and on the
  bucket, so a candidate with a .docx could not attach a CV at all.
- "Couldn't open the CV" was `cv-access` guessing the path `<seekerId>/cv.pdf`
  instead of reading `job_seeker_profiles.cv_url` — and charging the CV-view
  credit *before* finding out the file was not there. It now checks first, and
  answers in JSON so the app can say what actually went wrong.
- Employer AI matching could only ever return 0: it compared the employer's
  brief against each candidate's own AI brief, and 0 of 159 candidates have
  one. It now falls back to the candidate's real profile text, then to the most
  complete profiles. Verified on production: 5 results where there were 0.
- Generated AI drafts are kept (`ai_assist_outputs`) instead of living in screen
  state, so leaving the applicant screen no longer means paying to read your own
  brief again, and a colleague can see it. Output lengths are capped in the
  schema and a house style forbids markdown.
- Following someone only refreshed the other person's counts, so your own
  "Following" never moved.
- Invited teammates now get an in-app notification as well as the email.
