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
