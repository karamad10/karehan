# Karehan — Launch-Readiness Checklist

One consolidated view of everything between "code complete" and "live in the stores." Status as of **2026-06-08**. ✅ done · ⏳ partly done / needs verification/input · ⛔ blocked on external accounts/credentials.

> Hosted Supabase, Expo/EAS, and Stripe test mode are now connected. This file is the single launch scoreboard; secret values stay in git-ignored env/temp files, never in docs.

---

## 1. App build & code
- ✅ All 7 V1 sub-projects built and tested.
- ✅ In-app account deletion + sign-out (Apple requirement).
- ✅ `app.json` identity: name/slug, iOS `bundleIdentifier` + Android `package` (`com.karehan.app`), `expo-notifications` plugin.
- ✅ `eas.json` scaffolded (build + submit profiles).
- ✅ Expo project linked in `app.json`: `@karehans-organization/karehan`, project ID `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`.
- ✅ New seeker job feed now falls back to recommended/interesting jobs instead of showing a blank first screen for new users.
- ✅ Password-reset deep-link session exchange is wired in the mobile auth provider.
- ✅ Notification icon/color configured for `expo-notifications`.
- ✅ In-app English/Arabic language switcher with persisted Arabic UI support.
- ⏳ **Confirm `com.karehan.app`** is the final bundle ID (permanent once published).

## 2. Backend (production)
- ✅ Hosted Supabase project created: `Karehan`, ref `mosozzwqubqrbarrpijn`, URL `https://mosozzwqubqrbarrpijn.supabase.co`.
- ✅ Local repo linked to the hosted project.
- ✅ All migrations pushed to hosted Supabase.
- ✅ Edge Functions deployed: `send-push`, `create-checkout-session`, `create-portal-session`, `stripe-webhook` (`stripe-webhook` deployed with `--no-verify-jwt`).
- ✅ `SEND_PUSH_SECRET` set in Supabase Edge Function secrets.
- ✅ Mobile/admin local env files pointed at the hosted project for UAT.
- ✅ EAS preview/production env values set for `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- ⏳ Set DB GUCs `app.send_push_url` + `app.send_push_key` manually in the Supabase SQL editor:
  ```sql
  alter database postgres set "app.send_push_url" = 'https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/send-push';
  alter database postgres set "app.send_push_key" = '<value from supabase/.temp/send-push-secret>';
  ```
- ⏳ Create/confirm review demo users on the hosted backend: one seeker, one employer, one admin.

## 3. Payments (Stripe)
- ✅ Stripe integration built (checkout/portal/webhook, gating, alerts).
- ✅ Stripe CLI installed and authenticated to the Karehan sandbox.
- ✅ Test-mode product created: `Karehan Pro` (`prod_UeWvUjS5hoWHA6`).
- ✅ Test-mode prices created:
  - Monthly: `price_1TfDsOChxygGo8MZf0RCRgrZ` — SAR 150/month.
  - Yearly: `price_1TfDsPChxygGo8MZZQf0spwj` — SAR 1440/year.
- ✅ Supabase function env set: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`.
- ✅ Stripe webhook endpoint registered: `https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/stripe-webhook`.
- ✅ Webhook listens for checkout, subscription, invoice paid, and invoice failed events.
- ✅ Stripe Customer Portal configuration created for billing management.
- ⏳ Rotate the Stripe **test** secret key before broader UAT because it was shared during setup, then update `STRIPE_SECRET_KEY` in Supabase again.
- ⏳ Verify checkout → webhook → DB subscription row → billing UI → notification end-to-end on a dev build using test card `4242 4242 4242 4242`.
- ⏳ Set final commercial prices before live mode (current test prices are SAR 150/month and SAR 1440/year).
- ⏳ Confirm the IAP-vs-web-checkout decision survives App Review (B2B 3.1.1 risk).

## 4. Push notifications
- ✅ Token registration, `send-push`, in-app centre + preferences built.
- ✅ EAS `projectId` is present in `apps/mobile/app.json`.
- ⏳ Finish the DB GUC setup in §2 so database-triggered push delivery can call `send-push`.
- ⏳ Verify real push delivery on a dev build (Expo Go cannot receive these pushes).

## 5. Legal
- ⏳ **Privacy Policy** drafted (`docs/legal/privacy-policy.md`) — fill placeholders, legal review, host publicly.
- ⏳ **Terms of Service** drafted (`docs/legal/terms-of-service.md`) — fill placeholders, legal review, host publicly.
- ⏳ Link both from the app (onboarding / Account) and the store listings.
- ⛔ Apple **App Privacy** nutrition label + Google **Data safety** form.

## 6. Store accounts (start ASAP — long lead times)
- ⛔ **Apple Developer Program** ($99/yr; 24–48h approval; possible ID/D-U-N-S checks).
- ⛔ **Google Play Console** ($25; identity verification; new personal accounts need 12 testers / 14 days closed testing before production).
- ✅ **Expo account** created/logged in; project belongs to `karehans-organization`.

## 7. EAS / build pipeline
- ✅ `eas.json` profiles scaffolded.
- ✅ `eas login` + project link complete.
- ✅ EAS preview/production public Supabase env values configured.
- ⛔ Fill `eas.json` submit placeholders (Apple API key id/issuer/team; Google service-account JSON).
- ⛔ Apple **App Store Connect API key** (`.p8` + Key ID + Issuer ID) for `eas submit`.
- ⛔ **APNs key** (`.p8`) uploaded to Expo for iOS push.
- ⛔ iOS signing (EAS-managed) + Android **upload keystore** (EAS-managed; back it up).
- ⏳ Run first EAS development/preview build against hosted Supabase and install it on a real device.
- ⏳ Verify password-reset email link → app deep link → set-new-password on a real device/dev build.

## 7b. Admin dashboard deployment
- ✅ Admin dashboard is built as a separate Next.js app under `apps/admin`.
- ✅ Vercel local metadata is ignored via `.gitignore` (`.vercel/`).
- ✅ Vercel upload ignores local caches/tooling via `.vercelignore`.
- ✅ Vercel project linked/created: `karamad10s-projects/karehan-admin`.
- ✅ Vercel env vars set for production and preview: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PRO_MONTHLY_PRICE`, `ADMIN_PRO_YEARLY_PRICE`.
- ✅ Admin dashboard deployed: `https://karehan-admin.vercel.app`.
- ✅ Playwright admin E2E suite added with screenshots for login, overview, users, jobs, content, broadcasts, filters, user/job moderation, content actions, broadcast sending, and sign-out.
- ✅ First hosted admin user created and deployed login verified by Playwright.

## 8. Store listings & assets
- ✅ Listing copy drafted (`docs/launch/store-listing.md`).
- ⛔ App icon 1024×1024 (no alpha) + screenshots (iPhone 6.7"/6.5"; Android phone) + Play feature graphic 1024×500.
- ⛔ App Store Connect app record (matches bundle ID); category, age rating, support URL.
- ⛔ Play Console app record; content rating, target audience, data safety.
- ⛔ **Demo accounts for review** — a working seeker login AND employer login on the prod backend.
- ⏳ (Recommended) **Arabic localization** of listing + screenshots for the GCC.

## 9. Submit → review → release
- ⛔ `eas build -p ios --profile production` → `eas submit -p ios`.
- ⛔ `eas build -p android --profile production` → `eas submit -p android`.
- ⛔ Submit for review; expect ≥1 rejection round (sign-in, privacy, IAP). Then release.

## 10. Pre-launch hardening (recommended, not strictly blocking)
- ⏳ `employer_profiles` public-column view (snippet read policy currently exposes contact columns).
- ⏳ Sign in with Apple config / OAuth role propagation if social login ships.
- ⏳ Confirm the Vercel admin deployment is protected by the `admin` role and server-only service-role env.
- ⏳ Add native mobile E2E automation (Maestro/Detox) after Play/Apple testing builds are stable; Playwright covers only browser-reachable admin flows.
- ⏳ Accessibility pass; E2E smoke tests.

---

### The critical path, shortest version
1. **Enroll** Apple + Google (today — longest lead times).
2. Finish Supabase push DB GUCs and rotate the Stripe test secret.
3. Run real-device UAT: sign up, password reset, seeker feed, employer profile, checkout, application flow, push notification, admin moderation.
4. **Legal**: finalize + host privacy/ToS.
5. **EAS**: credentials, first development/preview build, then production build settings.
6. **Assets + listings** (+ demo accounts) → build → submit → review → release.

---

# Appendix — Running / testing the app on a dev machine (step-by-step)

> **You cannot use Expo Go.** Karehan bundles custom native modules (`react-native-pdf`, `react-native-blob-util`, push) that Expo Go doesn't contain — it will say *"Incompatible SDK / needs a newer version"* and refuse to run, on any Expo Go version. You must build a **development build** (a custom dev client). Build it once; then the Metro dev server (`pnpm dev`) drives it.

## 0. Prerequisites (every machine)
- **Node.js 20+**, **pnpm 9** (`corepack enable`), **git**, **Docker Desktop** (runs the local Supabase stack).
- Clone the repo and from the repo root run the backend + env bootstrap:
  ```bash
  corepack enable
  pnpm install
  pnpm dev:setup          # starts local Supabase (Docker), applies migrations, writes the .env files
  ```
  `pnpm dev:setup` writes `apps/mobile/.env` (and `apps/admin/.env.local`) pointing at the local stack (`http://127.0.0.1:54321`). See **§4 networking** before testing on a physical device or Android emulator.

Then pick ONE build path below (A/B/C).

## A. iOS Simulator — all local, no accounts (recommended on a Mac)
1. Install **Xcode** from the Mac App Store (large download; includes the iOS Simulator). Open it once to accept the licence and let it install components.
2. Install **CocoaPods** if prompted: `brew install cocoapods` (or `sudo gem install cocoapods`).
3. Build + launch the dev client in the Simulator (first run also runs `expo prebuild` → generates `ios/`, and `pod install`; takes several minutes):
   ```bash
   pnpm --filter @karehan/mobile run:ios
   ```
   This uses an unsigned iOS Simulator build; no Apple Developer account or signing certificate is required.
4. After the first build, day-to-day you only need Metro:
   ```bash
   pnpm dev        # backend + env + Metro; the installed dev build reloads from it
   ```
   - No Apple Developer account is needed for the Simulator.
   - The iOS Simulator shares the Mac's network, so the local Supabase URL (`127.0.0.1:54321`) works as-is.

## B. Android emulator — all local, no accounts
1. Install **Android Studio**; in its SDK Manager install an SDK platform + create a virtual device (AVD); start the emulator.
2. Build + launch (first run runs prebuild → generates `android/`):
   ```bash
   pnpm --filter @karehan/mobile run:android
   ```
3. Then `pnpm dev` for subsequent runs.
   - ⚠️ **Networking:** an Android emulator can't reach the host's `127.0.0.1`. Edit `apps/mobile/.env` and set `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321` (the emulator's alias for the host), then restart Metro (`pnpm dev:clean`).

## C. Physical device, no local native toolchain — cloud build via EAS
Use this if you don't want to install Xcode/Android Studio. **Android is easiest** (installable APK, no Apple account).
1. Log in to the existing Expo/EAS project (`@karehans-organization/karehan`):
   ```bash
   npx eas login
   ```
2. Build a development client in the cloud:
   ```bash
   cd apps/mobile
   npx eas build --profile development --platform android   # ~10–20 min; produces an installable APK
   ```
   (iOS device dev builds also require an **Apple Developer account** for signing; an iOS *simulator* dev build needs Xcode to run it — so for iOS prefer path A.)
3. Install the APK on the phone (scan the link from the EAS build page), then start Metro and open the app from its dev-client launcher:
   ```bash
   pnpm dev
   ```
   - ⚠️ **Networking (physical device):** the phone must reach BOTH Metro and Supabase over the LAN. Metro: Expo serves on the machine's LAN IP automatically (phone + computer on the same Wi-Fi). Supabase: local Supabase binds to `127.0.0.1` and is **not** reachable from the phone — for device testing either (a) point `EXPO_PUBLIC_SUPABASE_URL` at the machine's LAN IP and configure the local stack to listen on `0.0.0.0`, or (b) simpler, point it at a **hosted Supabase project**. Edit `apps/mobile/.env` accordingly and `pnpm dev:clean`.

## 4. Networking cheat-sheet (which Supabase URL to use)
| Where the app runs | `EXPO_PUBLIC_SUPABASE_URL` |
|---|---|
| iOS Simulator (Mac) | `http://127.0.0.1:54321` (default — works) |
| Android emulator | `http://10.0.2.2:54321` |
| Physical phone (local backend) | `http://<your-computer-LAN-IP>:54321` + bind local Supabase to `0.0.0.0` |
| Physical phone (easiest) | a **hosted** Supabase URL |

## 5. Admin dashboard (web — separate app)
```bash
pnpm dev:admin     # http://localhost:3000
```
Needs an `admin`-role user: sign up in the mobile app, then in Supabase Studio (`http://127.0.0.1:54323`) SQL editor:
`update public.profiles set role='admin' where email='you@example.com';`

## 6. What works locally vs. needs extra config
- ✅ Auth, profiles, jobs, applications, in-app notifications, moderation, account deletion — all work against the local stack.
- ✅ **Hosted UAT backend** is linked and deployed: Supabase migrations/functions, EAS public env, and Stripe test-mode secrets are configured.
- ⚙️ **Push delivery** to a device still needs the DB GUCs in §2 plus a real dev build/device verification — in-app notifications still appear without it.
- ⚙️ **Stripe payments** are wired in test mode, but still need a full dev-build checkout test with an authenticated employer and test card `4242 4242 4242 4242`.

## 7. Troubleshooting
- **"Unable to resolve module …"** (often after `pnpm install`): `pnpm dev:clean` (clears Metro cache).
- **Expo Go "incompatible"**: expected — use a dev build (this appendix). Expo Go is not supported.
- **Stale native build after adding a native dependency**: re-run `pnpm --filter @karehan/mobile run:ios` / `run:android` (a new native module requires recompiling the dev build, not just Metro).
- **"No code signing certificates are available" on iOS**: you are building for a physical device. Use `pnpm --filter @karehan/mobile run:ios` for the Simulator, or `pnpm --filter @karehan/mobile run:ios:device` after configuring Apple Developer signing.
- **First `run:ios` fails on pods**: ensure CocoaPods is installed (`brew install cocoapods`) and retry.
