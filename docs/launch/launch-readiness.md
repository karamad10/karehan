# Karehan — Launch-Readiness Checklist

One consolidated view of everything between "code complete" and "live in the stores." Status as of **2026-06-04**. ✅ done · ⏳ partly done / needs your input · ⛔ blocked on your accounts/credentials.

> The detailed how-to for each item lives in the git-ignored `TODO.md` (🏪 publishing, 💳 payments, 🔔 push deploy, 🛠️ admin). This file is the single launch scoreboard.

---

## 1. App build & code
- ✅ All 7 V1 sub-projects built, tested, committed.
- ✅ In-app account deletion + sign-out (Apple requirement).
- ✅ `app.json` identity: name/slug, iOS `bundleIdentifier` + Android `package` (`com.karehan.app`), `expo-notifications` plugin.
- ✅ `eas.json` scaffolded (build + submit profiles).
- ⏳ **Confirm `com.karehan.app`** is the final bundle ID (permanent once published).
- ⏳ Add a notification icon/color for `expo-notifications` (optional polish).

## 2. Backend (production)
- ⛔ Create the **hosted Supabase project** (staging/prod).
- ⛔ Push all migrations to it (`supabase db push` / link + `migration up`).
- ⛔ Deploy Edge Functions: `send-push`, `create-checkout-session`, `create-portal-session`, `stripe-webhook` (the last with `--no-verify-jwt`).
- ⛔ Set DB GUCs `app.send_push_url` + `app.send_push_key` and the `send-push` `SEND_PUSH_SECRET` (push delivery gate).
- ⛔ Point the apps' production env at the hosted project.

## 3. Payments (Stripe)
- ✅ Stripe integration built (checkout/portal/webhook, gating, alerts).
- ⛔ Create the **Pro product** + monthly & yearly **prices** (test mode first); copy price IDs.
- ⛔ Set function env: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`.
- ⛔ Register the webhook endpoint (the deployed `stripe-webhook` URL) in the Stripe dashboard.
- ⛔ Verify checkout→webhook→DB→notification end-to-end on a dev build (test card `4242…`).
- ⏳ Set real prices (mockups/MRR use placeholder SAR 150/1440).
- ⏳ Confirm the IAP-vs-web-checkout decision survives App Review (B2B 3.1.1 risk).

## 4. Push notifications
- ✅ Token registration, `send-push`, in-app centre + preferences built.
- ⛔ `eas init` to create the EAS `projectId` (push tokens need it).
- ⛔ Verify real push delivery on a dev build (Expo Go can't receive push).

## 5. Legal
- ⏳ **Privacy Policy** drafted (`docs/legal/privacy-policy.md`) — fill placeholders, legal review, host publicly.
- ⏳ **Terms of Service** drafted (`docs/legal/terms-of-service.md`) — fill placeholders, legal review, host publicly.
- ⏳ Link both from the app (onboarding / Account) and the store listings.
- ⛔ Apple **App Privacy** nutrition label + Google **Data safety** form.

## 6. Store accounts (start ASAP — long lead times)
- ⛔ **Apple Developer Program** ($99/yr; 24–48h approval; possible ID/D-U-N-S checks).
- ⛔ **Google Play Console** ($25; identity verification; new personal accounts need 12 testers / 14 days closed testing before production).
- ⛔ **Expo account** (free) → `eas login`.

## 7. EAS / build pipeline
- ✅ `eas.json` profiles scaffolded.
- ⛔ `eas login` + `eas init` (writes `projectId`).
- ⛔ Fill `eas.json` submit placeholders (Apple API key id/issuer/team; Google service-account JSON).
- ⛔ Apple **App Store Connect API key** (`.p8` + Key ID + Issuer ID) for `eas submit`.
- ⛔ **APNs key** (`.p8`) uploaded to Expo for iOS push.
- ⛔ iOS signing (EAS-managed) + Android **upload keystore** (EAS-managed; back it up).
- ⛔ Set prod Supabase env for EAS builds (`EXPO_PUBLIC_SUPABASE_URL`/`ANON_KEY`).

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
- ⏳ Promote the first admin via SQL; deploy the admin (Vercel) with its env.
- ⏳ Accessibility pass; E2E smoke tests.

---

### The critical path, shortest version
1. **Enroll** Apple + Google + Expo (today — longest lead times).
2. **Hosted Supabase** + deploy functions + **wire Stripe** (test mode) → verify on a dev build.
3. **Legal**: finalize + host privacy/ToS.
4. **EAS**: `eas init`, credentials, prod env.
5. **Assets + listings** (+ demo accounts) → build → submit → review → release.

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
1. Create a free account at https://expo.dev, then:
   ```bash
   npx eas login
   cd apps/mobile && npx eas init      # writes extra.eas.projectId into app.json (also enables push)
   ```
2. Build a development client in the cloud:
   ```bash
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
- ⚙️ **Push delivery** to a device needs an EAS `projectId` (`eas init`) + the push GUCs/secret (see §2/§4 above) — in-app notifications still appear without it.
- ⚙️ **Stripe payments** need live/test Stripe keys + the deployed webhook (see §3) — the billing screen renders but checkout won't transact until wired.

## 7. Troubleshooting
- **"Unable to resolve module …"** (often after `pnpm install`): `pnpm dev:clean` (clears Metro cache).
- **Expo Go "incompatible"**: expected — use a dev build (this appendix). Expo Go is not supported.
- **Stale native build after adding a native dependency**: re-run `pnpm --filter @karehan/mobile run:ios` / `run:android` (a new native module requires recompiling the dev build, not just Metro).
- **"No code signing certificates are available" on iOS**: you are building for a physical device. Use `pnpm --filter @karehan/mobile run:ios` for the Simulator, or `pnpm --filter @karehan/mobile run:ios:device` after configuring Apple Developer signing.
- **First `run:ios` fails on pods**: ensure CocoaPods is installed (`brew install cocoapods`) and retry.
