import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * The native config the store builds come from. Report RPT-2026-014 §7 found the
 * Android app asking to draw over other apps and to use the microphone, neither
 * of which it needs. These pin the fix, and pin the store identity that must
 * never change after release.
 */
const MOBILE = join(__dirname, "../../../../apps/mobile");
const app = JSON.parse(readFileSync(join(MOBILE, "app.json"), "utf8")).expo;
const plugin = (name: string) =>
  app.plugins.find((p: unknown) => (Array.isArray(p) ? p[0] === name : p === name));

it("never requests the microphone", () => {
  expect(plugin("expo-image-picker")[1].microphonePermission).toBe(false);
});

it("blocks the overlay and audio permissions outright", () => {
  expect(app.android.blockedPermissions).toEqual(
    expect.arrayContaining(["android.permission.RECORD_AUDIO", "android.permission.SYSTEM_ALERT_WINDOW"]),
  );
});

it("does not ask for biometrics it never uses", () => {
  expect(app.android.blockedPermissions).toEqual(
    expect.arrayContaining(["android.permission.USE_BIOMETRIC", "android.permission.USE_FINGERPRINT"]),
  );
});

// Report RPT-2026-014 §7/§9: ~100 MB installed is heavy on Syria's networks.
// R8 + resource shrinking, with keep rules for the reflective PDF and file libraries.
it("shrinks release builds and keeps the libraries R8 would break", () => {
  const props = plugin("expo-build-properties")[1].android;
  expect(props.enableMinifyInReleaseBuilds).toBe(true);
  expect(props.enableShrinkResourcesInReleaseBuilds).toBe(true);
  for (const pkg of ["org.wonday.pdf", "com.github.barteksc.pdfviewer", "io.legere.pdfiumandroid", "com.ReactNativeBlobUtil"]) {
    expect(props.extraProguardRules).toContain(`-keep class ${pkg}.**`);
  }
});

it("ships none of the unused font and web packages", () => {
  const pkg = JSON.parse(readFileSync(join(MOBILE, "package.json"), "utf8"));
  for (const name of ["@expo-google-fonts/fraunces", "@expo-google-fonts/hanken-grotesk", "@expo-google-fonts/poppins", "react-native-web"]) {
    expect(pkg.dependencies[name]).toBeUndefined();
  }
});

it("explains why it wants the camera and photos", () => {
  const picker = plugin("expo-image-picker")[1];
  expect(picker.cameraPermission).toMatch(/profile photo/);
  expect(picker.photosPermission).toMatch(/profile/);
});

// Report RPT-2026-014 §9: a direct download alongside the stores, for Syria.
it("has an APK profile for the direct download, without touching store submission", () => {
  const eas = JSON.parse(readFileSync(join(MOBILE, "eas.json"), "utf8"));
  expect(eas.build.apk).toMatchObject({ extends: "production", distribution: "internal", android: { buildType: "apk" } });
  expect(eas.submit.production.android).toMatchObject({ track: "internal", serviceAccountKeyPath: "./google-play-service-account.json" });
  expect(eas.submit.production.ios).toMatchObject({ ascAppId: "6778230487", appleTeamId: "H6Y78Q6XSV" });
});

// Report RPT-2026-014 §6: `talentsouq.com` is not ours. No source in the app or
// admin may send anyone there (the owned domain is talentsouq.it.com).
it("never points at talentsouq.com", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      if (["node_modules", ".next", ".expo", "__tests__", "android", "ios"].includes(entry)) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(tsx?|json)$/.test(entry)) {
        const text = readFileSync(full, "utf8");
        if (/(^|[^.\w])(www\.)?talentsouq\.com\b|@talentsouq\.com\b/.test(text)) offenders.push(full);
      }
    }
  };
  for (const dir of ["apps/mobile/src", "apps/mobile/app", "apps/admin/app"]) walk(join(MOBILE, "../..", dir));
  expect(offenders).toEqual([]);
});

it("keeps the store identity fixed", () => {
  expect([app.slug, app.owner, app.android.package, app.ios.bundleIdentifier]).toEqual([
    "karehan",
    "karehans-organization",
    "com.karehan.app",
    "com.karehan.app",
  ]);
});
