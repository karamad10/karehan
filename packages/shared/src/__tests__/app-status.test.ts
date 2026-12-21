import { compareAppVersions, decideAppGate, isAppVersion, parseAppStatus } from "../app-status";

const status = (over: Record<string, unknown> = {}) =>
  parseAppStatus({
    maintenance: { enabled: false, message_en: "", message_ar: "" },
    versions: { min_ios: "1.0.0", min_android: "1.0.0", latest_ios: "1.0.0", latest_android: "1.0.0" },
    is_admin: false,
    ...over,
  });

describe("compareAppVersions", () => {
  it.each([
    ["1.0.0", "1.0.0", 0],
    ["1.0", "1.0.0", 0],
    ["1.0.1", "1.0.0", 1],
    ["1.0.0", "1.0.1", -1],
    ["1.10.0", "1.9.9", 1],
    ["2", "1.99.99", 1],
  ])("%s vs %s = %d", (a, b, expected) => {
    expect(compareAppVersions(a, b)).toBe(expected);
  });
});

it("isAppVersion accepts dotted numbers only", () => {
  expect(isAppVersion("1.2.3")).toBe(true);
  expect(isAppVersion("1")).toBe(true);
  expect(isAppVersion("1.2.3-beta")).toBe(false);
  expect(isAppVersion("")).toBe(false);
  expect(isAppVersion(null)).toBe(false);
});

describe("decideAppGate", () => {
  it("is open when nothing is switched on", () => {
    expect(decideAppGate(status(), "ios", "1.0.0")).toEqual({ kind: "open" });
  });

  it("shows maintenance to everyone but admins, with both messages", () => {
    const on = status({ maintenance: { enabled: true, message_en: "Back soon", message_ar: "نعود قريباً" } });
    expect(decideAppGate(on, "android", "1.0.0")).toEqual({ kind: "maintenance", messageEn: "Back soon", messageAr: "نعود قريباً" });
    expect(decideAppGate({ ...on, is_admin: true }, "android", "1.0.0")).toEqual({ kind: "open" });
  });

  it("maintenance wins over a required update", () => {
    const both = status({ maintenance: { enabled: true }, versions: { min_ios: "2.0.0" } });
    expect(decideAppGate(both, "ios", "1.0.0").kind).toBe("maintenance");
  });

  it("requires an update below the platform's minimum, and only that platform's", () => {
    const s = status({ versions: { min_ios: "1.0.1", min_android: "1.0.0", latest_ios: "1.0.1", latest_android: "1.0.0" } });
    expect(decideAppGate(s, "ios", "1.0.0")).toEqual({ kind: "updateRequired", required: "1.0.1" });
    expect(decideAppGate(s, "android", "1.0.0")).toEqual({ kind: "open" });
  });

  it("offers an optional update between minimum and latest", () => {
    const s = status({ versions: { min_ios: "1.0.0", latest_ios: "1.1.0", min_android: "1.0.0", latest_android: "1.0.0" } });
    expect(decideAppGate(s, "ios", "1.0.5")).toEqual({ kind: "updateAvailable", latest: "1.1.0" });
    expect(decideAppGate(s, "ios", "1.1.0")).toEqual({ kind: "open" });
  });

  it("never blocks an unknown installed version (dev builds)", () => {
    const s = status({ versions: { min_ios: "9.0.0", min_android: "9.0.0" } });
    expect(decideAppGate(s, "ios", null)).toEqual({ kind: "open" });
    expect(decideAppGate(s, "ios", "dev")).toEqual({ kind: "open" });
  });
});

describe("parseAppStatus fails open", () => {
  it.each([null, undefined, "x", 42, {}, { maintenance: "on" }, { versions: { min_ios: "not-a-version" } }])(
    "treats %p as no restriction",
    (raw) => {
      expect(decideAppGate(parseAppStatus(raw), "ios", "1.0.0")).toEqual({ kind: "open" });
    },
  );

  it("only a literal true switches maintenance on", () => {
    expect(parseAppStatus({ maintenance: { enabled: "true" } }).maintenance.enabled).toBe(false);
    expect(parseAppStatus({ is_admin: "true" }).is_admin).toBe(false);
  });
});
