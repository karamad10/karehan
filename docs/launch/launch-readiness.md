# TalentSouq — Launch Readiness Checklist

---

# 🚨🚨 ANDROID SIGNING — READ FIRST 🚨🚨

## ⛔️ NEVER regenerate the Android keystore.

> ## Google Play permanently requires the upload key:
> ## `SHA1: 5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6`
> ## Any other signing key → Play rejects the upload ("signed with the wrong key").

- **DO NOT** create/replace the keystore in `eas credentials`.
- **DO NOT** change `owner`/`slug` in `apps/mobile/app.json` (`karehans-organization` / `karehan`) — it splits credentials and pulls a different keystore.
- EAS reuses `5D:2E` automatically if left alone.
- Verify any build before upload: `keytool -printcert -jarfile <file>.aab | grep SHA1` → must be `5D:2E…`.
- **History:** the keystore was regenerated multiple times (keys `5D:2E`, `EF:C2`, `CB:09`, `AA:EB`); Google had locked onto `CB:09`, causing ~6 rejected builds over 2 days. Resolved via a Play **upload-key reset** to `5D:2E`. Recovery cert: `~/Desktop/upload_certificate.pem`.

---

Consolidated view of everything between "code complete" and "live in the stores." Status as of **2026-08-30**, with a full re-verification against live systems on **2026-09-21** recorded in [`LAUNCH.md`](../../LAUNCH.md) — where the two disagree, LAUNCH.md was checked more recently and wins.

**Corrected 2026-09-21:** the domain now serves HTTPS and `/privacy`, `/terms` and
both `.well-known` files return 200; the `cvs` bucket exists and is private. Still
open and *not* previously listed: six Edge Functions are missing in production,
`pnpm deploy` never deploys functions, 95% of the production database is seed
data, no MX record exists for either domain, and no Sentry DSN is set on EAS.

Legend: ✅ done · ⏳ needs verification/input · ⛔ blocked on external account, credential, or asset.

Secret values stay in git-ignored env files, EAS, Supabase, Stripe, Vercel, or store dashboards. Do not paste them into docs.

> Ordered, current view of what is left: [`NEXT_STEPS.md`](../../NEXT_STEPS.md).
> This file is the reference detail behind it.

## Current Build Health

- ✅ Mobile typecheck passes: `pnpm --filter @talentsouq/mobile typecheck`.
- ✅ Mobile lint passes, 0 warnings: `pnpm --filter @talentsouq/mobile lint`.
- ✅ Mobile tests pass: 31 suites, 122 tests.
- ✅ Shared tests pass: 21 suites, 116 tests.
- ✅ Admin typecheck passes: `pnpm --filter @talentsouq/admin typecheck`.
- ✅ `expo-doctor` dependency warning resolved: `@expo/metro-runtime ~56.0.15` pinned in `package.json`.
- ✅ EAS production env contains `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- ✅ Android remote `versionCode` is `27`; iOS `buildNumber` is `19` (both 2026-08-30).

## 1. App Identity And Code

- ✅ V1 feature set is built: Foundation/Auth, Profiles, Jobs, Applications, Notifications, Payments, Admin.
- ✅ App identity is set in `apps/mobile/app.json`.
- ✅ Android package: `com.karehan.app`.
- ✅ iOS bundle identifier: `com.karehan.app`.
- ✅ Expo owner/project: `@karehans-organization/karehan` (EAS account name; app display name is TalentSouq).
- ✅ EAS project ID: `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`.
- ✅ Account deletion exists in seeker and employer profile screens.
- ✅ English/Arabic UI support exists.
- ✅ Google Play app record expects Android package `com.karehan.app`.
- ✅ Legal links added to seeker and employer Profile screens (Privacy Policy + Terms of Service).

## 2. Backend And Hosted Services

- ✅ Hosted Supabase project exists: `TalentSouq`, ref `mosozzwqubqrbarrpijn`, URL `https://mosozzwqubqrbarrpijn.supabase.co`.
- ✅ Hosted migrations and Edge Functions are deployed.
- ✅ Deployed Edge Functions: `send-push`, `create-checkout-session`, `create-portal-session`, `stripe-webhook`.
- ✅ EAS production env has the public Supabase values.
- ⏳ Configure push delivery. **Not with `alter database ... set`** — hosted
  Supabase refuses that with `42501: permission denied to set parameter`. The
  settings live in Vault, which `public.app_setting()` reads:

  ```sql
  select vault.create_secret(
    'https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/send-push',
    'app.send_push_url');
  select vault.create_secret('<the SEND_PUSH_SECRET value>', 'app.send_push_key');
  ```

  See `DO-THIS.md` step 1, which does this and the email key together.

- ⏳ Create production review/demo accounts: one seeker, one employer, and one admin.
- ⏳ Verify password reset deep link on a real dev/preview build.
- ⏳ Add `talentsouq://set-new-password` to Supabase Auth → URL Configuration → Redirect URLs.
- ⏳ Confirm `cvs` storage bucket exists and has an RLS policy allowing authenticated seeker uploads.

## 3. Payments

- ✅ Stripe test-mode checkout, portal, webhook, subscription rows, and employer gating are built.
- ✅ Test-mode product and monthly/yearly prices exist.
- ✅ Stripe webhook endpoint points to hosted Supabase.
- ⏳ Rotate any test secret that was shared during setup before broader UAT.
- ⏳ Verify checkout -> webhook -> DB subscription -> billing UI on a real dev/preview build using a Stripe test card.
- ⏳ Confirm final commercial prices before live mode.
- ⏳ Reconfirm the web-checkout decision against App Review / Play policy for the final product shape.
- ⛔ **Checkout cannot work until the web app serves HTTPS.** Stripe validates
  `success_url` / `cancel_url` / the portal's `return_url` as http(s) and rejects
  an app scheme, so they now point at `https://talentsouq.it.com/billing/return`
  (a page in `apps/admin` that bounces back to `talentsouq://billing`). Same
  domain blocker as the legal pages below. Set `PUBLIC_WEB_URL` as a Supabase
  secret to use a preview host in the meantime.
- ⏳ Set the four bundle price secrets (`STRIPE_PRICE_{BASIC,PREMIUM}_{UPFRONT,INSTALLMENTS}`)
  — checkout throws "missing Stripe price secret" without them.
- ⏳ In Stripe → Settings → Billing → Customer portal, **disable cancellation**:
  the portal would otherwise let a customer end a 12-month commitment at the next
  monthly invoice. See `docs/specs/subscription-bundles.md` §4.3.
- ⏳ Test the bundles with a **second seat**, not just the founder: invite an
  admin and a recruiter and confirm each sees the company's plan, jobs, pipeline
  and interviews, and that only owner/admin see the billing actions.
- ⏳ The **independent-recruiter tier** (`docs/specs/freelance-recruiter-subscription.md`)
  is built but hidden. To launch it: create the three monthly solo prices and the
  three one-time top-up prices in Stripe, set their secrets, and build with
  `EXPO_PUBLIC_SOLO_TIER=1`. Doing nothing leaves it invisible.
- ⏳ **Nine migrations are pending on production** (six from 2026-09-16, three
  from 2026-09-21). Verified 2026-09-21 against a local stack: all 98 replay
  cleanly from empty, 45/45 DB integration tests pass, `db advisors` reports no
  errors, and there is **no drift** between local and remote history. `pnpm deploy`
  re-runs those checks and previews the SQL before applying it.

> The short, human-only version of this whole file is [`LAUNCH.md`](../../LAUNCH.md).

## 4. Push Notifications

- ✅ Token registration, notification preferences, in-app notification center, and `send-push` are built.
- ✅ EAS `projectId` is present in `app.json`.
- ⏳ Verify actual push delivery on a real development or preview build. Expo Go is not supported.
- ⏳ For iOS, upload/configure APNs credentials in Expo/EAS before production push testing.

## 5. Android Release Path

Primary Android build command:

```bash
cd apps/mobile
pnpm dlx eas-cli build --platform android --profile production --wait
```

This produces the Google Play `.aab`.

Download an Android build:

```bash
pnpm dlx eas-cli build:list --platform android --status finished --limit 5
pnpm dlx eas-cli build:download --build-id YOUR_BUILD_ID
```

Automated Google Play upload:

```bash
pnpm dlx eas-cli submit --platform android --profile production --latest --wait
```

- ✅ Android production profile exists in `apps/mobile/eas.json`.
- ✅ Android package is configured.
- ✅ `apps/mobile/google-play-service-account.json` is present (git-ignored), so EAS Submit works.
- ✅ Google **upload-key reset** to `5D:2E` applied (June 2026). Builds now upload cleanly.
- ✅ Android production build + auto-submit ran 2026-08-30 → `versionCode 27`, Play **internal** track.
- ⏳ Do not upload AABs signed with any other key (`CB:09…`, `EF:C2…`, `AA:EB…`); Google Play will reject them for this app record.
- ⏳ Back up the Android upload keystore from EAS. NEVER regenerate it.
- ⏳ Promote from `internal` once verified on hardware.
- ⏳ Complete Play Console app content: Data safety, content rating, target audience, ads declaration, privacy policy URL, app access/reviewer credentials.
- ⏳ Upload screenshots and Play feature graphic.

## 6. iOS Release Path

```bash
cd apps/mobile
pnpm dlx eas-cli build --platform ios --profile production --wait
pnpm dlx eas-cli submit --platform ios --profile production --latest --wait
```

- ✅ iOS bundle identifier is configured.
- ✅ `eas.json` includes Apple ID, App Store Connect app ID, and Apple team ID.
- ✅ Apple Developer Program / App Store Connect access confirmed (team `H6Y78Q6XSV`, ASC app `6778230487`).
- ✅ Signing credentials managed through EAS — distribution cert and provisioning profile valid to **2027-06-09**.
- ✅ iOS production build + auto-submit ran 2026-08-30 → `buildNumber 19`, TestFlight.
- ⏳ Complete App Store metadata, privacy nutrition label, age rating, screenshots, support URL, and demo credentials.

## 7. Legal And Store Listing

- ✅ **Resolved 2026-09-16** — entity confirmed from the Dubai trade licence
  (no. 1547905): Triovate Management Consultancies L.L.C, Dubai, UAE. The
  published pages at `docs/legal` were never live; the actually-published
  `apps/admin/app/privacy/page.tsx` and `terms/page.tsx` now carry this entity
  and address, and were already correctly governed by UAE law.
- ✅ Privacy Policy live: `apps/admin/app/privacy/page.tsx` — entity: Triovate Management Consultancies L.L.C (Dubai, UAE, licence 1547905), jurisdiction: UAE, contact: privacy@talentsouq.it.com (moved off talentsouq.com, which the company does not own — report RPT-2026-014 §6). Sentry added to service providers.
- ✅ Terms of Service live: `apps/admin/app/terms/page.tsx` — refund policy and liability cap (AED 500 / fees paid) in place.
- ⏳ Lawyer review of both legal docs' substantive terms (liability cap, data-transfer language) before hosting is still worthwhile now that the entity is settled.
- ⛔ Host both docs at public URLs (`https://talentsouq.it.com/privacy` and `https://talentsouq.it.com/terms`) — the full street address is now filled in (Office 08, Sheikh Shuaib R-190SH, Bur Dubai). **The domain does not currently serve HTTPS** — see `NEXT_STEPS.md` item 1.
- ✅ Legal links added to seeker and employer Profile screens.
- ✅ Store listing copy: `docs/launch/store-listing.md` — English + Arabic (ar-SA) localization complete.
- ✅ Google Play Data safety answers: `docs/launch/play-data-safety.md`.
- ✅ Apple App Privacy nutrition label answers: `docs/launch/apple-app-privacy.md`.
- ⛔ Store assets — export from Canva and drop into `apps/mobile/assets/images/`:
  - App icon (1024×1024 PNG, no alpha) — saved to Canva: "Professional App Icon with Rounded 'TS' or Briefcase"
  - Android adaptive icon foreground (PNG, transparent bg) — saved to Canva: "Layered 'TS' Monogram with Depth"
  - Google Play feature graphic (1024×500 PNG) — saved to Canva: "Sleek TalentSouq Recruitment Graphic"
  - Screenshot mockups (4 screens) — saved to Canva; replace with real device captures before submission.
  - iPhone screenshots: 6.7" and 6.5" sets.

## 8. Admin Dashboard

- ✅ Admin dashboard is built under `apps/admin`.
- ✅ Production URL: `https://talentsouq-admin.vercel.app`.
- ✅ Vercel env vars are configured for production/preview.
- ✅ Playwright admin E2E suite exists.
- ✅ Hosted admin login has been verified.
- ⛔ **The live deployment is stale.** Verified 2026-08-30: `/privacy`, `/terms`,
  `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`
  all return **404**, although all four exist in `apps/admin` on this branch.
  This app is also what will serve the public career pages and job deep links,
  so it must be redeployed before the domain is pointed at it.
- ⏳ Keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- ⏳ Run a smoke test before production store submission:

  ```bash
  ADMIN_E2E_BASE_URL=https://talentsouq-admin.vercel.app \
  ADMIN_E2E_EMAIL=<admin-email> \
  ADMIN_E2E_PASSWORD=<admin-password> \
  pnpm --filter @talentsouq/admin e2e
  ```

## 9. Real-Device UAT

Before submitting to stores, verify on Android and iOS development/preview builds:

- Sign up and log in.
- Password reset email -> app deep link -> set new password.
- Seeker profile creation, CV upload/view, job feed/search/save/apply.
- Employer profile creation, job posting, applicant review/status changes.
- Messages and unread behavior.
- Notifications and notification preferences.
- Stripe checkout and customer portal for employers.
- Account deletion.
- Admin moderation and broadcast flow on a disposable staging/local dataset.

## 10. Shortest Critical Path

Steps 1–3 of the original path are done (Expo Doctor clean, both production
builds shipped 2026-08-30, EAS Submit wired for both stores). What is left:

1. Point `talentsouq.it.com` at a host that serves HTTPS — it currently resolves
   but does not answer on 443.
2. Redeploy `apps/admin` (the live deployment 404s on `/privacy`, `/terms`, and
   both `.well-known` files).
3. ✅ Done — legal entity resolved (Triovate Management Consultancies L.L.C,
   Dubai, UAE); live `/privacy` and `/terms` pages updated.
4. Fill the Play app-signing SHA-256 into `assetlinks.json`, then rebuild.
5. Create production review/demo accounts (seeker, employer, admin).
6. Complete Play Console + App Store Connect content and upload store assets.
7. Run real-device UAT on both platforms, then submit for review.

The ordered version of this, with verification commands, is
[`NEXT_STEPS.md`](../../NEXT_STEPS.md).

## Appendix — Local Development

See `apps/mobile/README.md` for the current mobile run/build/release commands.

The short version:

```bash
pnpm dev:setup
pnpm --filter @talentsouq/mobile run:android
pnpm dev
```

Android emulator Supabase URL:

```bash
EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321
```

Expo Go is not supported for this app.
