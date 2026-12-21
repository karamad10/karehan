/**
 * Maintenance mode and forced update (app_settings "maintenance" and
 * "app_versions", read through the get_app_status() RPC).
 *
 * Pure logic, shared by the app's status gate and the admin site's form, and
 * unit-tested. The gate fails OPEN: if the status can't be read or is
 * malformed, nobody is blocked.
 */

export type AppPlatform = "ios" | "android";

export type AppStatus = {
  maintenance: { enabled: boolean; message_en: string; message_ar: string };
  versions: { min_ios: string; min_android: string; latest_ios: string; latest_android: string };
  is_admin: boolean;
};

export type AppGate =
  | { kind: "open" }
  | { kind: "maintenance"; messageEn: string; messageAr: string }
  | { kind: "updateRequired"; required: string }
  | { kind: "updateAvailable"; latest: string };

const VERSION = /^\d+(\.\d+){0,3}$/;

/** True for "1", "1.2", "1.2.3", "1.2.3.4" — the only shapes we compare. */
export function isAppVersion(value: unknown): value is string {
  return typeof value === "string" && VERSION.test(value.trim());
}

/** Numeric comparison of dotted versions: -1, 0 or 1. Missing parts count as 0 ("1.2" == "1.2.0"). */
export function compareAppVersions(a: string, b: string): number {
  const pa = a.trim().split(".").map(Number);
  const pb = b.trim().split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** Reads the RPC's JSON defensively; anything missing or malformed becomes "no restriction". */
export function parseAppStatus(raw: unknown): AppStatus {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const m = (obj.maintenance && typeof obj.maintenance === "object" ? obj.maintenance : {}) as Record<string, unknown>;
  const v = (obj.versions && typeof obj.versions === "object" ? obj.versions : {}) as Record<string, unknown>;
  const ver = (x: unknown) => (isAppVersion(x) ? x.trim() : "0");
  return {
    maintenance: {
      enabled: m.enabled === true,
      message_en: typeof m.message_en === "string" ? m.message_en : "",
      message_ar: typeof m.message_ar === "string" ? m.message_ar : "",
    },
    versions: {
      min_ios: ver(v.min_ios),
      min_android: ver(v.min_android),
      latest_ios: ver(v.latest_ios),
      latest_android: ver(v.latest_android),
    },
    is_admin: obj.is_admin === true,
  };
}

/**
 * What the app should show. Order matters: maintenance first (nothing works),
 * then a required update, then an optional one. Admins pass maintenance so
 * they can check things while it's on; they still get update prompts.
 * An unknown installed version (dev builds, Expo Go) never blocks.
 */
export function decideAppGate(status: AppStatus, platform: AppPlatform, installed: string | null | undefined): AppGate {
  if (status.maintenance.enabled && !status.is_admin) {
    return { kind: "maintenance", messageEn: status.maintenance.message_en, messageAr: status.maintenance.message_ar };
  }
  if (!isAppVersion(installed)) return { kind: "open" };
  const min = platform === "ios" ? status.versions.min_ios : status.versions.min_android;
  const latest = platform === "ios" ? status.versions.latest_ios : status.versions.latest_android;
  if (compareAppVersions(installed, min) < 0) return { kind: "updateRequired", required: min };
  if (compareAppVersions(installed, latest) < 0) return { kind: "updateAvailable", latest };
  return { kind: "open" };
}

export const STORE_URLS: Record<AppPlatform, string> = {
  ios: "https://apps.apple.com/app/id6778230487",
  android: "https://play.google.com/store/apps/details?id=com.karehan.app",
};
