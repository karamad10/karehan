import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PLAN_PRICING, formatAed, priceFor, upfrontSaving } from "../pricing";
import { PACKAGE_PLANS, PLANS, plansFor } from "../plans";

describe("plan pricing", () => {
  it("quotes every tier that is offered to an account", () => {
    for (const kind of ["company", "individual"] as const) {
      for (const tier of plansFor(kind)) {
        const mode = kind === "company" ? "upfront" : "installments";
        expect(priceFor(tier, mode)).not.toBeNull();
      }
    }
  });

  it("ignores the billing mode for a solo tier — there is no 12-month term", () => {
    expect(priceFor("solo_growth", "upfront")).toBe(699);
    expect(priceFor("solo_growth", "installments")).toBe(699);
  });

  it("charges the yearly figure upfront and the monthly one in installments", () => {
    expect(priceFor("basic", "upfront")).toBe(PLAN_PRICING.basic.yearly);
    expect(priceFor("basic", "installments")).toBe(PLAN_PRICING.basic.monthly);
  });

  // Checkout charges the Stripe price, which scripts/stripe-setup.mjs creates.
  it("shows the amounts the Stripe setup script creates", () => {
    const script = readFileSync(join(__dirname, "../../../../scripts/stripe-setup.mjs"), "utf8");
    const amount = (env: string) => Number(new RegExp(`"${env}".*?amount: (\\d+)`).exec(script)?.[1]);
    for (const plan of PACKAGE_PLANS) {
      const env = `STRIPE_PRICE_${plan.toUpperCase()}`;
      expect(amount(`${env}_MONTHLY`)).toBe(priceFor(plan, "installments"));
      expect(amount(`${env}_YEARLY`)).toBe(priceFor(plan, "upfront"));
    }
  });

  it("never claims a saving the buyer does not get", () => {
    for (const tier of PLANS) {
      const saving = upfrontSaving(tier);
      if (saving === null) continue;
      const { monthly, yearly } = PLAN_PRICING[tier];
      expect(saving).toBe(monthly! * 12 - yearly!);
      expect(saving).toBeGreaterThan(0);
    }
  });

  it("has no saving to offer on a monthly-only tier", () => {
    expect(upfrontSaving("solo_pro")).toBeNull();
  });

  it("formats in AED with thousands separators", () => {
    expect(formatAed(14990)).toBe("AED 14,990");
  });
});

describe("decided prices", () => {
  it("no plan on sale has a provisional price", () => {
    for (const plan of PACKAGE_PLANS) expect(PLAN_PRICING[plan].provisional).toBe(false);
  });
});
