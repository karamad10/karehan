import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { planLabel, type BillingMode, type Plan } from "@talentsouq/shared";
import { Button, Display, Icon, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSubscription } from "../../src/billing/useSubscription";
import { supabase } from "../../src/lib/supabase";

/**
 * Feature lines per tier, straight from the bundle spec. Deliberately literal
 * copy rather than generated from PLAN_LIMITS: this is sales surface, and the
 * numbers a buyer needs to see (CV views per year, outreach emails) live in
 * `credit_plan_allowances` on the server, not in the client's tier table.
 */
const TIER_FEATURES: Record<Plan, string[]> = {
  free: [
    "2 active jobs",
    "50 CV searches a month",
    "Candidate messaging",
    "1 user login",
  ],
  basic: [
    "25 job postings a year",
    "2,000 CV searches a month",
    "3,000 CV views & downloads a year",
    "7,500 outreach emails a year",
    "2 user logins",
    "Manual response management",
  ],
  premium: [
    "50 pro job postings a year",
    "Unlimited CV search & summaries",
    "6,000 CV views & downloads a year",
    "15,000 outreach emails a year",
    "4 user logins",
    "AI-powered response manager",
    "Featured employer badge",
    "Dedicated account manager",
  ],
};

const ORDER: Plan[] = ["free", "basic", "premium"];

function formatDate(iso: string | null): string | null {
  return iso ? new Date(iso).toLocaleDateString() : null;
}

export default function Billing() {
  const t = useTheme();
  const params = useLocalSearchParams<{ status?: string }>();
  const {
    isLoading, plan, isPaid, isTrialing, isBasic,
    termStart, termEnd, billingMode, cancelAtPeriodEnd, invalidate,
  } = useSubscription();
  const [mode, setMode] = useState<BillingMode>("upfront");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.status) invalidate();
    // Refresh subscription state when returning from Stripe; invalidate is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.status]);

  if (isLoading) {
    return (
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}>
        <SkeletonList count={2} />
      </ScrollView>
    );
  }

  const started = formatDate(termStart);
  const ends = formatDate(termEnd);

  const call = async (fn: string, body: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.functions.invoke(fn, { body });
    if (error) throw error;
    return data as Record<string, unknown> | null;
  };

  const startCheckout = async (tier: Plan) => {
    if (tier === "free") return;
    setBusy(true);
    try {
      const data = await call("create-checkout-session", { tier, mode });
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error("The checkout page could not be opened.");
      await WebBrowser.openBrowserAsync(url);
      invalidate();
    } catch (error) {
      Alert.alert("Couldn't start checkout", error instanceof Error ? error.message : "Please try again.");
    } finally { setBusy(false); }
  };

  const openPortal = async () => {
    setBusy(true);
    try {
      const data = await call("create-portal-session");
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error("The billing page could not be opened.");
      await WebBrowser.openBrowserAsync(url);
      invalidate();
    } catch (error) {
      Alert.alert("Couldn't open billing", error instanceof Error ? error.message : "Please try again.");
    } finally { setBusy(false); }
  };

  const upgradeToPremium = () => {
    Alert.alert(
      "Upgrade to Premium",
      "Your current term keeps running and your usage so far carries over. Stripe will charge the difference for the rest of the term.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Upgrade",
          onPress: async () => {
            setBusy(true);
            try {
              await call("upgrade-subscription");
              invalidate();
              Alert.alert("You're on Premium", "Your allowances have been raised for the rest of the term.");
            } catch (error) {
              Alert.alert("Couldn't upgrade", error instanceof Error ? error.message : "Please try again.");
            } finally { setBusy(false); }
          },
        },
      ],
    );
  };

  const cancel = () => {
    Alert.alert(
      "End subscription",
      billingMode === "installments" && ends
        ? `Both bundles run a fixed 12-month term. Billing continues monthly until ${ends}, and the plan ends then.`
        : `Your plan stays active until ${ends ?? "the end of the term"} and will not renew.`,
      [
        { text: "Keep plan", style: "cancel" },
        {
          text: "End subscription",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await call("cancel-subscription");
              invalidate();
            } catch (error) {
              Alert.alert("Couldn't cancel", error instanceof Error ? error.message : "Please try again.");
            } finally { setBusy(false); }
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}>
      <Display style={{ fontSize: t.font.size.display }}>Plans &amp; billing</Display>

      {/* Current term. The spec requires the start and end date to be visible,
          not just the next renewal — with monthly installments those differ. */}
      <View style={{ borderRadius: t.radius.lg, padding: t.spacing.md, backgroundColor: isPaid ? t.color.primary : t.color.surface, borderWidth: isPaid ? 0 : 1, borderColor: t.color.line }}>
        <Text raw style={{ color: isPaid ? "#fff" : t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>
          {isPaid ? `${planLabel(plan)}${isTrialing ? " · Trial" : ""}` : "Free plan"}
        </Text>
        <Text style={{ color: isPaid ? "rgba(255,255,255,0.85)" : t.color.muted, fontSize: t.font.size.meta, marginTop: 3 }}>
          {isPaid
            ? `${started ? `${started} – ` : ""}${ends ?? ""}${cancelAtPeriodEnd ? " · ends, will not renew" : ""}`
            : "Up to 2 active jobs · no featured listings"}
        </Text>
        {isPaid && billingMode ? (
          <Text style={{ color: isPaid ? "rgba(255,255,255,0.85)" : t.color.muted, fontSize: t.font.size.meta, marginTop: 2 }}>
            {billingMode === "installments" ? "Billed monthly over a 12-month term" : "Paid upfront for 12 months"}
          </Text>
        ) : null}
      </View>

      {!isPaid ? (
        <View style={{ flexDirection: "row", backgroundColor: t.color.surface2, padding: 3, borderRadius: t.radius.pill }}>
          {(["upfront", "installments"] as const).map((value) => (
            <Pressable
              key={value}
              onPress={() => setMode(value)}
              style={{ flex: 1, alignItems: "center", padding: 10, borderRadius: t.radius.pill, backgroundColor: mode === value ? t.color.surface : "transparent" }}
            >
              <Text raw style={{ color: mode === value ? t.color.ink : t.color.muted, fontFamily: t.font.family.uiBold }}>
                {value === "upfront" ? "Pay upfront" : "Monthly"}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {ORDER.map((tier) => {
        const active = plan === tier;
        return (
          <View key={tier} style={{ backgroundColor: t.color.surface, borderColor: active ? t.color.primary : t.color.line, borderWidth: active ? 2 : 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text raw style={{ fontFamily: t.font.family.display, fontSize: t.font.size.title, color: t.color.ink }}>
                {planLabel(tier)}
              </Text>
              {active ? <Text raw style={{ color: t.color.primary, fontFamily: t.font.family.uiBold }}>Current plan</Text> : null}
            </View>

            {TIER_FEATURES[tier].map((feature) => (
              <View key={feature} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Icon name="check" size={15} color={t.color.success} />
                <Text raw style={{ color: t.color.ink, flex: 1 }}>{feature}</Text>
              </View>
            ))}

            {tier !== "free" && !isPaid ? (
              <Button
                label={`Start ${planLabel(tier)}${mode === "installments" ? " · monthly" : ""}`}
                loading={busy}
                onPress={() => startCheckout(tier)}
              />
            ) : null}
            {tier === "premium" && isBasic ? (
              <Button label="Upgrade to Premium" loading={busy} onPress={upgradeToPremium} />
            ) : null}
          </View>
        );
      })}

      {isPaid ? (
        <>
          <Button label="Payment method & invoices" variant="secondary" loading={busy} onPress={openPortal} />
          {!cancelAtPeriodEnd ? (
            <Button label="End subscription" variant="ghost" loading={busy} onPress={cancel} />
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}
