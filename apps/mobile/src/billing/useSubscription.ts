import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { effectivePlan } from "@talentsouq/shared";

export function useSubscription() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const key = ["subscription", uid];

  const query = useQuery({
    queryKey: key,
    enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("subscriptions").select("*").eq("employer_id", uid!).maybeSingle();
      return data ?? { employer_id: uid!, plan: "free", status: "free", cancel_at_period_end: false, current_period_end: null, trial_ends_at: null, billing_cycle: null };
    },
  });

  const plan = effectivePlan(query.data as { status?: string } | null);
  const status = (query.data as any)?.status ?? "free";

  function invalidate() {
    qc.invalidateQueries({ queryKey: key });
  }

  async function startCheckout(cycle: "monthly" | "yearly") {
    const { data, error } = await supabase.functions.invoke("create-checkout-session", { body: { cycle } });
    if (error) throw error;
    if (data?.url) await WebBrowser.openBrowserAsync(data.url);
  }

  async function openPortal() {
    const { data, error } = await supabase.functions.invoke("create-portal-session", { body: {} });
    if (error) throw error;
    if (data?.url) await WebBrowser.openBrowserAsync(data.url);
  }

  return {
    ...query,
    plan,
    status,
    isPro: plan === "pro",
    isTrialing: status === "trialing",
    currentPeriodEnd: (query.data as any)?.current_period_end ?? null,
    cancelAtPeriodEnd: !!(query.data as any)?.cancel_at_period_end,
    billingCycle: (query.data as any)?.billing_cycle ?? null,
    invalidate,
    startCheckout,
    openPortal,
  };
}
