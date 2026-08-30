# Publishing TODO — karehan → TalentSouq rebrand (iOS + Android)

Follow-along checklist for shipping the TalentSouq rebrand to the App Store and Play Store.

> **Where this stands (2026-08-30):** the in-repo work is done and both production
> builds have shipped — Android `versionCode 27` to the Play internal track, iOS
> `buildNumber 19` to TestFlight. What is left below is store-console data entry
> and the domain.
>
> ⛔ **`talentsouq.it.com` does not serve HTTPS yet** (DNS resolves, port 443 times
> out), and the deployed admin app 404s on `/privacy`, `/terms` and both
> `.well-known` files. Every URL-dependent box below is blocked until those two
> are fixed — see items 1 and 2 in [`NEXT_STEPS.md`](NEXT_STEPS.md).

> **The golden rule:** rebranding = change what **users see** (name, icon, screenshots, domain).
> It does **NOT** mean changing the app's technical **identifiers**. Changing the bundle
> identifier / package / slug / signing key creates a **brand-new app** on the stores — you'd
> lose the existing listing, reviews, installs, and ratings, and have to re-review from zero.

---

## 0. What must NEVER change (leave exactly as-is)

- [ ] iOS `bundleIdentifier`: `com.karehan.app`
- [ ] Android `package`: `com.karehan.app`
- [ ] Expo `slug`: `karehan`
- [ ] Expo `owner`: `karehans-organization`
- [ ] EAS `projectId`: `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`
- [ ] Android **upload keystore** (`@karehans-organization__karehan.jks`) — Play upload key `5D:2E…`.
      **Do not regenerate.** Do not delete the `.jks` files.
- [ ] iOS App Store Connect app ID `6778230487`

These are internal plumbing. Users never see `com.karehan.app`. Keeping them means this is a
listing update, not a new submission.

## 1. What DOES change (user-facing)

The in-app display name (`app.json` → `expo.name`) is **already** `TalentSouq`, and the URL
scheme is already `talentsouq`. Remaining user-facing work:

- [ ] Confirm `talentsouq.it.com` is registered, live over HTTPS, and controlled by you.
- [ ] Legal pages resolve: `https://talentsouq.it.com/privacy` and `https://talentsouq.it.com/terms` → HTTP 200. (Wired in-app under audit item #8.)
- [ ] App icon / splash / adaptive icon reflect TalentSouq branding (`apps/mobile/assets/images/`).
- [ ] Deep-link + share domain hosted (audit item #17): `.well-known/apple-app-site-association` and `.well-known/assetlinks.json` on `talentsouq.it.com` (served by the Vercel `apps/admin` app or a static host).

## 2. App Store Connect (iOS)

- [ ] Sign in → app `6778230487`.
- [ ] **App Information → Name**: set to `TalentSouq` (public listing name; ≤ 30 chars). This is
      independent of the binary and can be edited without a new build.
- [ ] **Subtitle / Promotional text / Description**: replace any "karehan" wording.
- [ ] **Screenshots / Preview**: re-upload if they show the old brand.
- [ ] **App Privacy → Privacy Policy URL**: `https://talentsouq.it.com/privacy`.
- [ ] **General → Support URL / Marketing URL**: point to talentsouq.it.com.
- [ ] If Associated Domains are added (item #17): enable the **Associated Domains** capability in
      the Apple Developer portal for `com.karehan.app`, add `applinks:talentsouq.it.com`, then rebuild.
- [x] New build: `eas build -p ios --profile production` → `eas submit -p ios` (uses existing
      `ascAppId` 6778230487, `appleTeamId` H6Y78Q6XSV). **Done 2026-08-30 — `buildNumber 19`, in TestFlight.**
- [ ] Submit for review with a note: "App display name updated to TalentSouq; same app, same
      bundle id." (Name changes occasionally trigger a trademark question — have proof of ownership
      of the TalentSouq name ready.)

## 3. Google Play Console (Android)

- [ ] Sign in → app with package `com.karehan.app`.
- [ ] **Main store listing → App name**: `TalentSouq` (≤ 30 chars).
- [ ] **Short + full description**: remove "karehan" wording.
- [ ] **Graphics**: replace icon / feature graphic / screenshots showing the old brand.
- [ ] **Store settings → Privacy Policy**: `https://talentsouq.it.com/privacy`.
- [ ] Deep links (item #17): **Setup → App links** should show `talentsouq.it.com` verified once
      `assetlinks.json` (with the **release** SHA-256, not the upload key) is hosted.
- [x] New build: `eas build -p android --profile production` → `eas submit -p android`
      (keeps the existing upload keystore — **do not** pass a new one).
      **Done 2026-08-30 — `versionCode 27`, uploaded with upload key `5D:2E…`.**
- [x] Roll out to the `internal` track first (per `eas.json`). **Done — sitting on `internal`.**
- [ ] Verify on hardware, then promote off `internal`.

## 4. In-repo changes that ship the rebrand (tracked under audit items)

- [ ] `app.json` icons/splash updated to TalentSouq art (if art is ready).
- [ ] Item #8: legal URLs moved to a single config constant, opened in-app.
- [ ] Item #17: HTTPS share links + `.well-known` files + associated-domains / intent-filters.
- [ ] Grep sweep: no user-visible string literally says "karehan" (identifiers may; strings must not).

## 4b. Item #17 — shareable job deep links (finish the scaffolding)

The in-repo work is **done**: HTTPS share URLs (`jobShareUrl`), deep-link routing
(`app/+native-intent.ts` maps `/jobs/:id` → job-detail), `associatedDomains` +
Android verified `intentFilters` in `app.json`, `.well-known` templates + a public
web fallback page (`apps/admin/`). Three things remain, all yours:

- [ ] **Redeploy `apps/admin` first.** Verified 2026-08-30: the live Vercel
      deployment 404s on `/privacy`, `/terms`, and both `.well-known` files even
      though all four exist in the repo. Pointing the domain at a stale deployment
      just moves the 404s onto the real domain.
- [ ] **Point `talentsouq.it.com` at the web host** that serves the `.well-known` files
      and `/jobs/[id]` page. They currently live in `apps/admin` (the Vercel Next app,
      which has **no** active middleware gate). If a different host serves
      talentsouq.it.com, copy `apps/admin/public/.well-known/*` and the `/jobs/[id]` route
      there instead. Verified 2026-08-30: DNS resolves to `162.255.119.34` but HTTPS
      times out — the domain is parked, not serving.
- [ ] **Fill the Android fingerprint**: replace `REPLACE_WITH_PLAY_APP_SIGNING_SHA256`
      in `apps/admin/public/.well-known/assetlinks.json` with the **app-signing**
      SHA-256 from Play Console → _App integrity → App signing key certificate_ (NOT
      the upload key). iOS AASA is already filled (`H6Y78Q6XSV.com.karehan.app`).
- [ ] **Rebuild + submit** so the native `associatedDomains` / intent-filters ship:
      `eas build -p ios && eas build -p android`, then submit.
- [ ] **Verify**: `curl -sI https://talentsouq.it.com/.well-known/apple-app-site-association`
      returns `200` + `content-type: application/json` with **no redirect**; the same for
      `assetlinks.json`; then paste a shared link into WhatsApp → it shows a preview card
      and opens the app when installed, the web page otherwise.
- [ ] Fill the real **App Store / Play** URLs in `apps/admin/app/jobs/[id]/page.tsx` if
      they differ from the defaults (App Store id `6778230487`, package `com.karehan.app`).

## 5. Post-release verification

- [ ] Store listings show **TalentSouq** on both platforms.
- [ ] Tapping a shared job link opens the app (installed) or the web fallback (not installed).
- [ ] Privacy/Terms open in-app and return 200.
- [ ] Existing users get the update in place (same app) — not prompted to install a "new" app.
