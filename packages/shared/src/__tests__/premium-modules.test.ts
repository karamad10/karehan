import { PREMIUM_MODULES, isPremiumModuleUnlocked, premiumModuleLabel, premiumModuleDescription } from "../premium-modules";

it("every module is locked for every current plan", () => {
  // Premium now exists, and these stay locked anyway: none of the three modules
  // is implemented, and the bundle spec's Premium package does not include
  // them. Unlocking them would put padlock-free entries in front of paying
  // customers that lead nowhere. Update MODULE_TIERS when one is actually built.
  for (const m of PREMIUM_MODULES) {
    expect(isPremiumModuleUnlocked(m, "free")).toBe(false);
    expect(isPremiumModuleUnlocked(m, "basic")).toBe(false);
    expect(isPremiumModuleUnlocked(m, "premium")).toBe(false);
  }
});

it("every module has a non-empty label and description", () => {
  for (const m of PREMIUM_MODULES) {
    expect(premiumModuleLabel(m).length).toBeGreaterThan(0);
    expect(premiumModuleDescription(m).length).toBeGreaterThan(0);
  }
});
