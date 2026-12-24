import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useOrganization } from "../employer/useOrganization";
import {
  canFeature,
  canPostJobs,
  downgradeTargets,
  effectivePlan,
  isSoloPlan,
  planFamily,
  hasAiResponseManager,
  hasDedicatedAccountManager,
  hasFeaturedEmployerBadge,
  rolloverMonths,
  seatLimit,
  upgradeTargets,
  type BillingMode,
  type Plan,
} from "@talentsouq/shared";

const EMPTY = {
  plan: "free" as const,
  status: "free" as const,
  cancel_at_period_end: false,
  current_period_end: null,
  trial_ends_at: null,
  billing_cycle: null,
  billing_mode: null,
  term_start: null,
  term_end: null,
};

export function useSubscription() {
  // The subscription row is keyed on the ORGANIZATION. For a founder that is
  // also their user id, which is why filtering by auth.uid() looked correct —
  // but an invited colleague on a 2- or 4-seat bundle matched no row at all and
  // was shown the whole app as if the company were on Free.
  const { organizationId } = useOrganization();
  const orgId = organizationId ?? undefined;
  const qc = useQueryClient();
  const key = ["subscription", orgId];

  const query = useQuery({
    queryKey: key,
    enabled: !!orgId,
    queryFn: async () => {
      const { data } = await supabase.from("subscriptions").select("*").eq("employer_id", orgId!).maybeSingle();
      return data ?? { employer_id: orgId!, ...EMPTY };
    },
  });

  const row = query.data as Record<string, any> | undefined;
  // Reads the stored tier, not just the status: "active" no longer implies
  // which of the two paid bundles was bought.
  const plan: Plan = effectivePlan(row ?? null);
  const status = row?.status ?? "free";

  function invalidate() {
    qc.invalidateQueries({ queryKey: key });
  }

  return {
    ...query,
    plan,
    status,
    isPaid: plan !== "free",
    isBasic: plan === "basic",
    isPremium: plan === "premium",
    isTrialing: status === "trialing",

    // Capabilities, resolved here so screens never re-derive them from the tier.
    canFeatureListings: canFeature(plan),
    hasEmployerBadge: hasFeaturedEmployerBadge(plan),
    hasResponseManager: hasAiResponseManager(plan),
    hasAccountManager: hasDedicatedAccountManager(plan),
    seats: seatLimit(plan),
    canPostJobs: canPostJobs(plan),
    rolloverMonths: rolloverMonths(plan),
    upgradesTo: upgradeTargets(plan),
    /** Empty when a year was paid upfront: a smaller package waits for the renewal. */
    downgradesTo: downgradeTargets(plan, (row?.billing_mode as BillingMode | null) ?? null),
    isSolo: isSoloPlan(plan),
    family: planFamily(plan),

    /** The 12-month commitment, which is what the dashboard must show. */
    termStart: (row?.term_start as string | null) ?? null,
    termEnd: (row?.term_end as string | null) ?? null,
    /** The Stripe billing period — equal to the term only when paid upfront. */
    currentPeriodEnd: (row?.current_period_end as string | null) ?? null,
    billingMode: (row?.billing_mode as BillingMode | null) ?? null,
    cancelAtPeriodEnd: !!row?.cancel_at_period_end,
    invalidate,
  };
}
