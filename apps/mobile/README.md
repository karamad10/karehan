# TalentSouq Mobile

Expo / React Native app for the TalentSouq job seeker and employer experiences.

The app is native-only (`ios` and `android` in `app.json`). Expo Go is not supported because TalentSouq uses custom native modules including `react-native-pdf`, `react-native-blob-util`, and push notifications. Use a local native build or an EAS development build.

## Quick Start

From the repo root:

```bash
corepack enable
pnpm install
pnpm dev:setup
pnpm dev
```

`pnpm dev:setup` starts local Supabase, applies migrations, and writes `apps/mobile/.env` from the local stack. `pnpm dev` starts Metro for an installed development build.

## Local Development Builds

iOS Simulator:

```bash
pnpm --filter @talentsouq/mobile run:ios
```

Android emulator or connected device:

```bash
pnpm --filter @talentsouq/mobile run:android
```

Android emulator networking needs the host alias:

```bash
EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321
```

For a physical phone, use a hosted Supabase URL or expose the local stack on your LAN.

## Verification

Run from the repo root before a release build:

```bash
pnpm --filter @talentsouq/mobile typecheck
pnpm --filter @talentsouq/mobile lint
pnpm --filter @talentsouq/mobile test -- --runInBand
cd apps/mobile && pnpm dlx expo-doctor
```

Current known Doctor item: `@expo/metro-runtime` should be `56.0.15` for `expo-router@56.2.11`. Fix with:

```bash
pnpm --filter @talentsouq/mobile add @expo/metro-runtime@56.0.15
```

## EAS Project

- Expo owner: `talentsouqs-organization`
- Project slug: `talentsouq`
- EAS project ID: `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`
- Android package: `com.karehan.app`
- iOS bundle ID: `com.karehan.app`
- EAS version source: remote
- Current Android remote `versionCode`: `4`

Public production env values must exist in EAS before cloud builds:

```bash
cd apps/mobile
pnpm dlx eas-cli env:push production --path .env
pnpm dlx eas-cli env:list
```

The required public keys are:

```bash
EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY
```

## Android Release Build

From the repo root:

```bash
pnpm install
pnpm --filter @talentsouq/mobile typecheck
pnpm --filter @talentsouq/mobile lint
pnpm --filter @talentsouq/mobile test -- --runInBand

cd apps/mobile
pnpm dlx eas-cli login
pnpm dlx eas-cli whoami
pnpm dlx eas-cli env:push production --path .env
pnpm dlx eas-cli build --platform android --profile production --wait
```

The production profile creates a store-ready Android App Bundle (`.aab`) for Google Play.

Before starting a paid EAS build, run the local pre-build gate:

```bash
./scripts/prebuild-android-release-check.sh
```

This verifies the local Android package config and prints the exact EAS
credential SHA1 that must be default before building. It also fails if the
native Gradle release build is accidentally hardcoded to debug signing, which
will bypass EAS upload credentials and produce a Play-rejected `.aab`.

The project includes `./plugins/with-android-release-signing-fix.js` in `app.json`
so Expo prebuild removes `signingConfig signingConfigs.debug` from release
builds and imports `eas-build.gradle` before EAS injects the selected upload
keystore.

### Sentry uploads

`scripts/ota.sh publish` sends the update's source maps to Sentry (EU region,
org `talentsouq`, project `karehan`), so crash reports show our code.
`metro.config.js` puts the matching ID in the bundle. A Sentry DSN is a public
address; the auth token is a secret, so never put `SENTRY_AUTH_TOKEN` in an
`EXPO_PUBLIC_` variable.

Store builds don't upload yet: the EAS profiles set
`SENTRY_DISABLE_AUTO_UPLOAD=true` and `SENTRY_DISABLE_NATIVE_DEBUG_UPLOAD=true`,
because a build fails when the upload can't sign in. Until then, a crash in the
code a store build shipped with (before its first OTA) is hard to read. To turn
it on, set `SENTRY_AUTH_TOKEN` (sensitive), `SENTRY_ORG`, `SENTRY_PROJECT` and
`SENTRY_URL=https://de.sentry.io/` in the EAS production environment, then remove
the two flags from the `production` profile.

Download the latest Android build:

```bash
pnpm dlx eas-cli build:list --platform android --status finished --limit 5
pnpm dlx eas-cli build:download --build-id YOUR_BUILD_ID
```

Before uploading an `.aab` to Google Play, verify the package and upload
certificate locally:

```bash
./scripts/check-android-aab.sh /path/to/application.aab
```

The script currently expects Android package `com.karehan.app` and upload
certificate SHA1 `5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6`.

For quick installable tester builds, use the preview profile:

```bash
pnpm dlx eas-cli build --platform android --profile preview --wait
```

## Google Play Upload

Manual upload:

1. Build the production `.aab`.
2. Open Play Console.
3. Create or open the TalentSouq app with package `com.karehan.app`.
4. Upload the `.aab` to internal testing, closed testing, or production.
5. Complete app content, privacy policy, Data safety, content rating, target audience, screenshots, feature graphic, and reviewer credentials.

Automated EAS Submit:

```bash
cd apps/mobile
pnpm dlx eas-cli submit --platform android --profile production --latest --wait
```

This requires a Google Play service account key at:

```bash
apps/mobile/google-play-service-account.json
```

The key file is secret and must not be committed.

## iOS Release Build

```bash
cd apps/mobile
pnpm dlx eas-cli build --platform ios --profile production --wait
pnpm dlx eas-cli submit --platform ios --profile production --latest --wait
```

iOS submission depends on App Store Connect setup, Apple team access, signing credentials, and review metadata.

## Store-Readiness Checklist

- Fix the `@expo/metro-runtime` Doctor warning.
- Confirm `com.karehan.app` is the final permanent Android package.
- Back up the Android upload keystore after the first production build.
- Add `google-play-service-account.json` only if using EAS Submit.
- Host the final privacy policy and terms.
- Add legal links inside the app Account/Profile area.
- Create production demo seeker and employer accounts for review.
- Capture Android screenshots and Play feature graphic.
- Complete Google Play Data safety and content-rating forms.
- Verify push delivery and Stripe checkout on a real development or preview build.


## Design-system ground rules (do not regress)

The palette is defined once in `apps/mobile/src/theme/tokens.ts`. Light and dark
carry **identical token keys** — enforced by `tokens.test.ts`.

- **Never a raw hex in a component.** Every colour comes from a semantic token.
- **One action colour:** `primary` (teal `#0E6E63`). Buttons, links, active tabs.
- `accent` (orange `#EA7C20`) means *needs attention* — expiring jobs, pending
  offers. Not decoration.
- `success` (green `#177344`) means *positive terminal state* — hired, verified.
  It is fixed across both role themes, which is why the ATS "Hired" bubble stays
  green on employer screens instead of picking up the role accent.
- `danger` is destructive only.
- `muted` is body/secondary text; `subtle` is one step lighter, for eyebrows and
  tertiary labels. Using the same token for both is what makes a card read flat.
- Every button is `Button` (variant + optional icon); every icon comes from the
  `icons` map in `src/ui/Icon.tsx`; blocks use `SectionCard`; empty lists use
  `EmptyState`; roles use `RoleBadge`.
- Header actions go through `HeaderActions` / `HeaderIconButton` so they share
  one 40pt grid and one badge treatment.
- RTL is handled **per row** (`flexDirection: isRTL ? "row-reverse" : "row"`),
  not by `forceRTL`. Any new row needs the same treatment.
- Every new user-facing string needs an Arabic entry in
  `src/i18n/translations.ts`.
