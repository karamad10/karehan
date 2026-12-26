# Mobile app end-to-end tests (Maestro)

Flows drive a Release build of the app on an iOS simulator, against the local
stack. They never touch production: the build points at `127.0.0.1:54321` (from
`apps/mobile/.env`), its updates are switched off (`EXUpdatesEnabled` is false in
local prebuilds), and `fixtures.mjs` refuses any non-local Supabase URL.

## One-time setup

- Java 17: `brew install openjdk@17`, then `export JAVA_HOME=/usr/local/opt/openjdk@17`
- Maestro: `curl -fsSL "https://get.maestro.mobile.dev" | bash`
- A simulator: `xcrun simctl create "TS-E2E iPhone" com.apple.CoreSimulator.SimDeviceType.iPhone-16 com.apple.CoreSimulator.SimRuntime.iOS-26-3`

## Build and install the app

```
cd apps/mobile/ios
LANG=en_US.UTF-8 xcodebuild -workspace Karehan.xcworkspace -scheme Karehan \
  -configuration Release -sdk iphonesimulator -derivedDataPath ../build/e2e-ios \
  CODE_SIGN_IDENTITY="-" CODE_SIGN_STYLE=Manual CODE_SIGNING_ALLOWED=YES \
  CODE_SIGNING_REQUIRED=NO PROVISIONING_PROFILE_SPECIFIER="" build
xcrun simctl install booted ../build/e2e-ios/Build/Products/Release-iphonesimulator/Karehan.app
```

The build must be signed for the simulator (the `-` identity above). Without it
the app gets no keychain access and stays on the splash screen.

After a JavaScript-only change, refresh the bundle instead of rebuilding:

```
cd apps/mobile
APP=build/e2e-ios/Build/Products/Release-iphonesimulator/Karehan.app
npx expo export:embed --platform ios --dev false --entry-file node_modules/expo-router/entry.js \
  --bundle-output $APP/main.jsbundle --assets-dest $APP
codesign --force --sign - --preserve-metadata=entitlements --timestamp=none $APP
xcrun simctl install booted $APP
```

## Run

```
pnpm e2e:up            # local Supabase, functions and mocks
pnpm e2e:mobile:ios    # creates test accounts, runs every flow, removes them
```

Pass flow files or folders to run only those, e.g.
`pnpm e2e:mobile:ios apps/mobile/e2e/maestro/seeker`. The runner picks the booted
simulator named "TS-E2E iPhone" (set `MAESTRO_DEVICE=<udid>` to choose another).
Results and screenshots go to `.e2e/maestro-output/`.

## Writing flows

- Start from `common/open-login.yaml` or `common/login.yaml`.
- Prefer a `testID` (`id:` in Maestro) for inputs; field labels are also the
  inputs' accessibility labels, so tapping a label can miss the field.
- Test data comes from `fixtures.mjs` through `-e` variables. Keep values that
  appear on screen free of letters whose case the app changes (job titles are
  title-cased).
- `common/switch.js` flips maintenance mode and the minimum app version;
  `common/suspend.js` suspends a test account.
- `common/email-code.js` reads the newest code mailed to `EMAIL` from the local
  Mailpit; `common/application-status.js` checks an application's status in
  the local database. Both refuse to run against anything but localhost.
- iOS slides "Use Strong Password?" up over a new-password box and asks
  "Save Password?" after sign-up. Run `common/dismiss-password-sheet.yaml`
  around password typing; Maestro sees the sheet only as the keyboard's
  `inputView`, not by its text. Number pads and secure keyboards have no
  dismiss key: tap plain text instead of `hideKeyboard`.
- A long form's last button can sit behind the tab bar, where Maestro still
  counts it as visible and taps the tab bar: run `common/form-bottom.yaml`
  first. `common/job-posted.js` and `common/account-gone.js` check the local
  database after posting a job and deleting an account.
- Date fields open a sheet whose date button opens the iOS calendar; days are
  named like "Saturday 15 December", and the calendar closes with a tap on the
  sheet's empty space (see `seeker/08-birth-date.yaml`).
- `DELETE_EMAIL` is a throwaway account for `seeker/10-delete-account.yaml`;
  no other flow may sign in with it.
- To check that a screen opens, add it to a screen tour (`seeker/03-screen-tour.yaml`,
  `employer/02-screen-tour.yaml`): `common/visit.yaml` opens it by deep link
  (`com.karehan.app:///route?param=...`, registered in every build) and waits for
  text only that screen shows. Fixtures provide `SEEKER_ID`, `EMPLOYER_ID`,
  `APPLICATION_ID` and `THREAD_ID` for screens that need an id.
- Every app screen must be listed in `docs/launch-readiness/flow-inventory.yml`
  with the flow that covers it; CI's coverage guard fails otherwise.
