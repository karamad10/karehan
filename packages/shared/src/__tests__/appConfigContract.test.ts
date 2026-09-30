import { readFileSync } from "node:fs";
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

it("explains why it wants the camera and photos", () => {
  const picker = plugin("expo-image-picker")[1];
  expect(picker.cameraPermission).toMatch(/profile photo/);
  expect(picker.photosPermission).toMatch(/profile/);
});

it("keeps the store identity fixed", () => {
  expect([app.slug, app.owner, app.android.package, app.ios.bundleIdentifier]).toEqual([
    "karehan",
    "karehans-organization",
    "com.karehan.app",
    "com.karehan.app",
  ]);
});
