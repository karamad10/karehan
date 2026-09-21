# What is left for you

Everything in this file needs a human with an account login. Nothing here can be
done from the codebase. Ordered: do 1 before 2, and so on.

Status: 2026-09-21. Green: lint, typecheck, 366 app tests, 45 DB tests, and
every migration replayed from empty against a local Postgres.

---

## 1. Make `talentsouq.it.com` serve HTTPS

DNS resolves, HTTP 302s, **HTTPS does not answer**. Blocks: checkout, privacy
policy URL (required by both stores), in-app legal links, job deep links, public
career pages.

1. Vercel → project running `apps/admin` → Settings → Domains → add
   `talentsouq.it.com` and `www.talentsouq.it.com`.
2. At the registrar, set the DNS records Vercel shows you (A `76.76.21.21`, or
   the CNAME for `www`). Remove the old A record `162.255.119.34`.
3. Wait for Vercel to issue the certificate (usually <10 min).

Verify — all four must be `200`:

```bash
for p in /privacy /terms /billing/return \
         /.well-known/assetlinks.json; do
  printf "%-40s" "$p"; curl -sI "https://talentsouq.it.com$p" -o /dev/null -w "%{http_code}\n"
done
```

## 2. Redeploy `apps/admin`

The live deployment is stale — `/privacy`, `/terms` and both `.well-known` files
404 even though they exist in the repo.

```bash
git push                      # push this branch / merge to main
# Vercel auto-deploys. Or force it:
pnpm dlx vercel --prod
```

Verify with the same curl loop as step 1.

## 3. Stripe — 4 prices, 4 secrets

Checkout throws `missing Stripe price secret` until this is done.

In Stripe → Products, create one product with **four recurring prices**:

| Price | Interval | Amount |
|---|---|---|
| Basic upfront | **year** | your annual Basic price |
| Basic installments | **month** | annual Basic ÷ 12 |
| Premium upfront | **year** | your annual Premium price |
| Premium installments | **month** | annual Premium ÷ 12 |

Then:

```bash
pnpm dlx supabase@2.116.0 secrets set \
  STRIPE_PRICE_BASIC_UPFRONT=price_xxx \
  STRIPE_PRICE_BASIC_INSTALLMENTS=price_xxx \
  STRIPE_PRICE_PREMIUM_UPFRONT=price_xxx \
  STRIPE_PRICE_PREMIUM_INSTALLMENTS=price_xxx \
  --project-ref mosozzwqubqrbarrpijn
```

## 4. Stripe — disable cancellation in the Customer Portal

Both bundles are a fixed 12-month commitment. The portal would let a customer
cancel at the next monthly invoice and walk away in month two.

Stripe → Settings → Billing → Customer portal → **turn OFF "Cancel
subscriptions"**. Leave payment method and invoice history ON.

(The app's own "End subscription" button handles the term correctly.)

## 5. Freelance recruiter tier (only if you want it live at launch)

The tier is built and hidden. To turn it on you need **three monthly prices**
and **three one-time prices** in Stripe:

| Secret | Type | Suggested |
|---|---|---|
| `STRIPE_PRICE_SOLO_STARTER` | recurring, month | AED 299 |
| `STRIPE_PRICE_SOLO_GROWTH` | recurring, month | AED 699 |
| `STRIPE_PRICE_SOLO_PRO` | recurring, month | AED 1,299 |
| `STRIPE_PRICE_TOPUP_SEARCH_25` | one-time | 25 extra searches |
| `STRIPE_PRICE_TOPUP_UNLOCK_25` | one-time | 25 extra unlocks |
| `STRIPE_PRICE_TOPUP_DOWNLOAD_25` | one-time | 25 extra CV downloads |

```bash
pnpm dlx supabase@2.116.0 secrets set \
  STRIPE_PRICE_SOLO_STARTER=price_xxx \
  STRIPE_PRICE_SOLO_GROWTH=price_xxx \
  STRIPE_PRICE_SOLO_PRO=price_xxx \
  STRIPE_PRICE_TOPUP_SEARCH_25=price_xxx \
  STRIPE_PRICE_TOPUP_UNLOCK_25=price_xxx \
  STRIPE_PRICE_TOPUP_DOWNLOAD_25=price_xxx \
  --project-ref mosozzwqubqrbarrpijn
```

Then show it in the app — it is hidden until this env var is set on the build:

```bash
pnpm dlx eas-cli env:create --name EXPO_PUBLIC_SOLO_TIER --value 1 --environment production
```

**If you do not want it at launch:** do nothing. No sign-up card, no tiers, no
change for anyone.

## 6. Deploy the database

**Nine migrations are pending on production** — the six subscription-bundle ones
from 16 Sep and the three from 21 Sep (solo tier, candidate unlocks + top-ups,
branding grant).

Verified on 21 Sep against a local stack:

- all 98 migrations replay cleanly from empty, plus the seed
- 45/45 DB integration tests pass against the result
- `db advisors` on the new schema: **no errors**, no new warnings
- migration history vs production: **no drift** — every remote version exists
  locally, nothing remote-only
- `db push --dry-run` lists exactly those nine and nothing else

So this is one command:

```bash
pnpm deploy
```

It re-runs all of those checks itself and prints the SQL before applying it.

## 7. Supabase — three settings

```sql
-- Push delivery (run in Supabase SQL editor)
alter database postgres set "app.send_push_url" = 'https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/send-push';
alter database postgres set "app.send_push_key" = '<the send-push secret>';
```

- Auth → URL Configuration → Redirect URLs: add `talentsouq://set-new-password`
  and `talentsouq://verify-email`.
- Storage: confirm the `cvs` bucket exists and is private.

## 8. Apple push credentials

EAS → your project → Credentials → iOS → push key. Upload or let EAS generate an
APNs key. Push will not deliver on TestFlight without it.

## 9. Play Console `assetlinks.json`

Play Console → your app → Setup → App signing → copy the **SHA-256** of the app
signing certificate. Paste it into
`apps/admin/public/.well-known/assetlinks.json` replacing
`REPLACE_WITH_PLAY_APP_SIGNING_SHA256`, then redeploy `apps/admin`.

Android job links do not open in the app until this is correct.

## 10. Store content

**Play Console:** Data safety (answers: `docs/launch/play-data-safety.md`),
content rating, target audience, ads declaration, privacy policy URL, app access
credentials, screenshots, 1024×500 feature graphic.

**App Store Connect:** metadata (`docs/launch/store-listing.md`), privacy
nutrition label (`docs/launch/apple-app-privacy.md`), age rating, 6.7" and 6.5"
screenshots, support URL, demo credentials.

**Assets to export from Canva into `apps/mobile/assets/images/`:** app icon
1024×1024 (no alpha), Android adaptive icon foreground, Play feature graphic,
screenshots.

## 11. Create three production accounts

One seeker, one employer, one admin. Stores require reviewer credentials, and
you need them for step 12.

## 12. Real-device test before submitting

On a preview build, not Expo Go:

- Sign up → verification code arrives → enter it → land in the app.
- Forgot password → email link → set new password.
- Seeker: profile, CV upload, search, apply.
- Employer: post a job, review an applicant, message them.
- **Employer with 2 seats:** invite an admin and a recruiter, then sign in as
  each. Both must see the company's jobs, pipeline, interviews and plan. Only
  owner/admin see the billing buttons.
- Checkout with Stripe test card `4242 4242 4242 4242` → returns to the app →
  plan and allowances update.
- Notifications arrive.
- Delete account.
- **If the freelance tier is on:** sign up from the third card, confirm no
  My Jobs tab, unlock a candidate (costs one credit, second open is free), buy a
  top-up, and move between Starter/Growth/Pro in both directions.

## 13. Ship

```bash
cd apps/mobile
pnpm dlx eas-cli build --platform android --profile production --wait
pnpm dlx eas-cli submit --platform android --profile production --latest --wait
pnpm dlx eas-cli build --platform ios --profile production --wait
pnpm dlx eas-cli submit --platform ios --profile production --latest --wait
```

🚨 **Never regenerate the Android keystore.** Play requires upload key
`SHA1: 5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6`. Do not
touch `owner`/`slug` in `app.json`. Verify before upload:

```bash
keytool -printcert -jarfile <file>.aab | grep SHA1
```

---

# Decisions only you can make

These are placeholders in the code right now. They are live numbers — change
them with an `UPDATE`, no deploy needed.

| Decision | Where it lives now | Current placeholder |
|---|---|---|
| Basic/Premium prices | Stripe | none set |
| Basic CV-summary allowance (spec says "limited") | `credit_plan_allowances` | 200/month |
| Does Basic include AI? | `credit_plan_allowances` | yes, 25/month |
| Assessment allowances | `credit_plan_allowances` | Basic 50, Premium 200 per month |
| Freelance tier prices | Stripe | 299 / 699 / 1,299 AED |
| Freelance allowances | `credit_plan_allowances` | 20/60/unlimited searches, 15/50/150 unlocks |
| Freelance credit cost per action | `credit_plan_allowances` | 1 search = 1, 1 unlock = 1, 1 download = 1 |
| Top-up pack size | `packages/shared/src/credits.ts` | 25 credits per pack |
| Account manager email | `apps/mobile/src/lib/links.ts` | `accounts@talentsouq.it.com` |
| Employer branding free period | `employer_branding_grants` | 12 months from account creation |
| Trade-licence verification at freelance sign-up | nothing checks it | optional free-text field only |

To change an allowance:

```sql
update public.credit_plan_allowances set total = 500
 where plan = 'basic' and credit_type = 'cv_summary';
```

---

# What I fixed that you should know about

- Checkout used `talentsouq://` return URLs, which Stripe rejects — it could
  never have opened. Now returns via `https://talentsouq.it.com/billing/return`.
- Invited team members (the 2nd–4th seats the bundles sell) saw an empty app and
  a "Free" plan, and a colleague's purchase would have been filed under their own
  profile. All billing and employer data is now organization-scoped.
- Candidate search charged one CV-search credit **per keystroke**.
- Email verification: the resend button was unreachable after sign-up, and codes
  from "resend" were rejected as invalid.
