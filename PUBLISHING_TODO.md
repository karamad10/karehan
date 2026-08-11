# Publishing TODO — karehan → TalentSouq rebrand (iOS + Android)

Follow-along checklist for shipping the TalentSouq rebrand to the App Store and Play Store.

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

- [ ] Confirm `talentsouq.com` is registered, live over HTTPS, and controlled by you.
- [ ] Legal pages resolve: `https://talentsouq.com/privacy` and `https://talentsouq.com/terms` → HTTP 200. (Wired in-app under audit item #8.)
- [ ] App icon / splash / adaptive icon reflect TalentSouq branding (`apps/mobile/assets/images/`).
- [ ] Deep-link + share domain hosted (audit item #17): `.well-known/apple-app-site-association` and `.well-known/assetlinks.json` on `talentsouq.com` (served by the Vercel `apps/admin` app or a static host).

## 2. App Store Connect (iOS)

- [ ] Sign in → app `6778230487`.
- [ ] **App Information → Name**: set to `TalentSouq` (public listing name; ≤ 30 chars). This is
      independent of the binary and can be edited without a new build.
- [ ] **Subtitle / Promotional text / Description**: replace any "karehan" wording.
- [ ] **Screenshots / Preview**: re-upload if they show the old brand.
- [ ] **App Privacy → Privacy Policy URL**: `https://talentsouq.com/privacy`.
- [ ] **General → Support URL / Marketing URL**: point to talentsouq.com.
- [ ] If Associated Domains are added (item #17): enable the **Associated Domains** capability in
      the Apple Developer portal for `com.karehan.app`, add `applinks:talentsouq.com`, then rebuild.
- [ ] New build: `eas build -p ios --profile production` → `eas submit -p ios` (uses existing
      `ascAppId` 6778230487, `appleTeamId` H6Y78Q6XSV).
- [ ] Submit for review with a note: "App display name updated to TalentSouq; same app, same
      bundle id." (Name changes occasionally trigger a trademark question — have proof of ownership
      of the TalentSouq name ready.)

## 3. Google Play Console (Android)

- [ ] Sign in → app with package `com.karehan.app`.
- [ ] **Main store listing → App name**: `TalentSouq` (≤ 30 chars).
- [ ] **Short + full description**: remove "karehan" wording.
- [ ] **Graphics**: replace icon / feature graphic / screenshots showing the old brand.
- [ ] **Store settings → Privacy Policy**: `https://talentsouq.com/privacy`.
- [ ] Deep links (item #17): **Setup → App links** should show `talentsouq.com` verified once
      `assetlinks.json` (with the **release** SHA-256, not the upload key) is hosted.
- [ ] New build: `eas build -p android --profile production` → `eas submit -p android`
      (keeps the existing upload keystore — **do not** pass a new one).
- [ ] Roll out to the `internal` track first (per `eas.json`), verify, then promote.

## 4. In-repo changes that ship the rebrand (tracked under audit items)

- [ ] `app.json` icons/splash updated to TalentSouq art (if art is ready).
- [ ] Item #8: legal URLs moved to a single config constant, opened in-app.
- [ ] Item #17: HTTPS share links + `.well-known` files + associated-domains / intent-filters.
- [ ] Grep sweep: no user-visible string literally says "karehan" (identifiers may; strings must not).

## 5. Post-release verification

- [ ] Store listings show **TalentSouq** on both platforms.
- [ ] Tapping a shared job link opens the app (installed) or the web fallback (not installed).
- [ ] Privacy/Terms open in-app and return 200.
- [ ] Existing users get the update in place (same app) — not prompted to install a "new" app.
