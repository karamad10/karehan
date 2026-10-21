# App size, permissions and the direct-download APK

Report RPT-2026-014 §7 and §9: about 100 MB installed is heavy on Syria's
networks (median mobile download 12.68 Mbps). The app asked for permissions it
does not use. Access to the stores varies in Syria, so there should be a direct
download next to them.

## Baseline (before this change)

Measured on the last production build, #39 (`453b506`, 2026-09-23):

| | |
|---|---|
| AAB size | **94.1 MB** |
| Native libraries | 106 MB uncompressed, 4 ABIs (arm64-v8a, armeabi-v7a, x86, x86_64). Play serves one ABI per device. |
| DEX (Java/Kotlin) | 54 MB uncompressed. No R8. |
| JS bundle | 6.5 MB |

Permissions in that build's merged manifest included `RECORD_AUDIO`,
`SYSTEM_ALERT_WINDOW`, `USE_BIOMETRIC` and `USE_FINGERPRINT`. None of them
is used by the app.

Command used to measure it:

```sh
curl -sSL -o build.aab <artifact url from `eas build:list`>
unzip -l build.aab            # sizes per folder
unzip -p build.aab base/manifest/AndroidManifest.xml | strings | grep -o "android.permission.[A-Z_]*" | sort -u
```

## What changed

- **R8 minification and resource shrinking** via `expo-build-properties`
  (`enableMinifyInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`).
  Keep rules protect the libraries that use reflection or JNI: the PDF viewer
  (`org.wonday.pdf`, `com.github.barteksc.pdfviewer`, `io.legere.pdfiumandroid`,
  Gson) and `react-native-blob-util`.
- **Removed unused packages:** `@expo-google-fonts/fraunces`, `hanken-grotesk`,
  `poppins` and `react-native-web` (zero imports).
- **Blocked permissions:** `RECORD_AUDIO` (image-picker `microphonePermission: false`
  plus `blockedPermissions`), `SYSTEM_ALERT_WINDOW` (dev-menu only),
  `USE_BIOMETRIC` / `USE_FINGERPRINT` (SecureStore is never used with
  `requireAuthentication`). Camera and photos stay, for the profile photo.
- **Push:** asked for once, after an in-app explanation, and never on first launch.

`packages/shared/src/__tests__/appConfigContract.test.ts` pins all of the above.

Still declared, and worth one more look on a device: `READ_EXTERNAL_STORAGE` /
`WRITE_EXTERNAL_STORAGE`. They come from libraries. The app reads files through the system
picker (no permission needed), so blocking them is probably safe. It has not been
verified on Android 12 or older, so they are left in for now.

## Verify on a preview build (Karam)

```sh
cd apps/mobile && pnpm dlx eas-cli build --platform android --profile preview
```

On a real Android phone:

1. Launch, sign in, and walk the app in Arabic.
2. Open a PDF CV (seeker CV view, and employer applicant CV). This exercises
   the R8 keep rules.
3. Upload a profile photo from the camera and from the gallery.
4. Upload a CV (PDF and Word).
5. Receive a push (schedule an interview from a second account).
6. Check the permissions in Settings → Apps → TalentSouq → Permissions:
   no microphone, no "display over other apps".
7. Record the installed size (Settings → Apps → TalentSouq → Storage) and the
   AAB/APK size here.

The manifest check needs no phone:
`unzip -p app.aab base/manifest/AndroidManifest.xml | strings | grep -E "RECORD_AUDIO|SYSTEM_ALERT_WINDOW|USE_BIOMETRIC"`
should print nothing.

**If launch crashes or PDFs stop opening:** set both `enable…InReleaseBuilds`
flags in `app.json` to `false` (spec decision D8). Keep the package removal and
the blocked permissions, and note the result here.

| Build | AAB | Installed | Notes |
|---|---|---|---|
| #39 (before) | 94.1 MB | ~100 MB (report) | |
| preview (after) | | | |

## Direct-download APK

`eas.json` has an `apk` profile: production channel and EAS environment, `buildType: "apk"`,
internal distribution, no version bump, and only the two phone ABIs
(`armeabi-v7a`, `arm64-v8a`; x86 is for emulators), which keeps the download small.

```sh
cd apps/mobile && npx eas-cli build --platform android --profile apk
cd ../.. && scripts/publish-apk.sh
```

`publish-apk.sh` downloads the latest finished APK build, uploads it to the public
`downloads` Storage bucket as `TalentSouq-<version>-<code>.apk`, and prints the four
`NEXT_PUBLIC_ANDROID_APK_*` values to set in Vercel (URL, size, version, SHA-256).
Redeploy the website and `talentsouq.it.com/android` goes live, linked from `/download`.
Without the variables `/android` redirects to `/download`.

JS-only changes reach APK installs through EAS Update like any production build. A new
native build means a new APK: build, publish, update the Vercel values.

The Supabase Free plan caps uploads at 50 MB per file; on Pro the bucket allows 200 MB.

A sideloaded APK is signed with the upload key. Play re-signs store installs with
its own key, so a store install cannot update the APK in place, and the reverse
is also true. The `/android` page says so.
