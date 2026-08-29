import type { Plan } from "./plans";

/**
 * Premium Modules (docs/specs/employer-mobile-app.md).
 *
 * Rendered locked (padlock) for standard-tier accounts; tapping opens an upsell
 * sheet rather than the feature. The spec's instruction is explicit —
 * "feature-flag per package tier from day one" — so entitlement is expressed
 * here rather than hardcoded at each call site.
 *
 * None of these three modules is implemented. Every one is currently gated to a
 * tier that no account holds, so they always render locked. That is deliberate:
 * it ships the upsell surface and the flag without pretending the feature exists.
 */
export const PREMIUM_MODULES = ["executive_search", "emiratization_hub", "salary_benchmarking"] as const;
export type PremiumModule = (typeof PREMIUM_MODULES)[number];

export function premiumModuleLabel(m: PremiumModule): string {
  switch (m) {
    case "executive_search": return "Executive Search";
    case "emiratization_hub": return "Emiratization Hub";
    case "salary_benchmarking": return "Salary Benchmarking";
  }
}

export function premiumModuleDescription(m: PremiumModule): string {
  switch (m) {
    case "executive_search": return "Leadership and C-level hiring service";
    case "emiratization_hub": return "NAFIS tracking, UAE national talent pool, compliance monitoring, and an Emiratization dashboard";
    case "salary_benchmarking": return "Market salary trends across the GCC";
  }
}

/**
 * Tiers that unlock each module. The plan model today is only free | pro, and
 * these modules sit above pro, so the lists are intentionally empty — every
 * module is locked for everyone until a higher tier exists. Add the tier name
 * here (and to `Plan`) when packaging is decided; no UI change is needed.
 */
const MODULE_TIERS: Record<PremiumModule, readonly Plan[]> = {
  executive_search: [],
  emiratization_hub: [],
  salary_benchmarking: [],
};

export function isPremiumModuleUnlocked(m: PremiumModule, plan: Plan): boolean {
  return MODULE_TIERS[m].includes(plan);
}
