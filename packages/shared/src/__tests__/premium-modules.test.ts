import { PREMIUM_MODULES, isPremiumModuleUnlocked, premiumModuleLabel, premiumModuleDescription } from "../premium-modules";

it("every module is locked for every current plan", () => {
  // No tier above `pro` exists yet, so MODULE_TIERS is deliberately empty for
  // all three modules — this is the test that would catch someone forgetting
  // to update this list the day a higher tier ships.
  for (const m of PREMIUM_MODULES) {
    expect(isPremiumModuleUnlocked(m, "free")).toBe(false);
    expect(isPremiumModuleUnlocked(m, "pro")).toBe(false);
  }
});

it("every module has a non-empty label and description", () => {
  for (const m of PREMIUM_MODULES) {
    expect(premiumModuleLabel(m).length).toBeGreaterThan(0);
    expect(premiumModuleDescription(m).length).toBeGreaterThan(0);
  }
});
