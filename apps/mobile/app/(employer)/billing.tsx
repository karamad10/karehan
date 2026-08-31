import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Button, Display, Icon, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSubscription } from "../../src/billing/useSubscription";
import { supabase } from "../../src/lib/supabase";

export default function Billing() {
  const t = useTheme();
  const params = useLocalSearchParams<{ status?: string }>();
  const { isLoading, isPro, isTrialing, currentPeriodEnd, cancelAtPeriodEnd, invalidate } = useSubscription();
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
  const [opening, setOpening] = useState(false);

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

  const renew = currentPeriodEnd ? new Date(currentPeriodEnd).toLocaleDateString() : null;
  const openBilling = async (kind: "checkout" | "portal") => {
    setOpening(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        kind === "checkout" ? "create-checkout-session" : "create-portal-session",
        { body: kind === "checkout" ? { cycle } : {} },
      );
      if (error) throw error;
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error("The billing page could not be opened.");
      await WebBrowser.openBrowserAsync(url);
      invalidate();
    } catch (error) {
      Alert.alert("Couldn't open billing", error instanceof Error ? error.message : "Please try again.");
    } finally { setOpening(false); }
  };

  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}>
      <Display style={{ fontSize: t.font.size.display }}>Plans &amp; billing</Display>

      <View style={{ borderRadius: t.radius.lg, padding: t.spacing.md, backgroundColor: isPro ? t.color.primary : t.color.surface, borderWidth: isPro ? 0 : 1, borderColor: t.color.line }}>
        <Text style={{ color: isPro ? "#fff" : t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>
          {isPro ? (isTrialing ? "Pro · Trial" : "Pro") : "Free plan"}
        </Text>
        <Text style={{ color: isPro ? "rgba(255,255,255,0.85)" : t.color.muted, fontSize: t.font.size.meta, marginTop: 3 }}>
          {isPro
            ? `${cancelAtPeriodEnd ? "Ends" : "Renews"}${renew ? ` ${renew}` : ""}`
            : "Up to 2 active jobs · no featured listings"}
        </Text>
      </View>

      {!isPro ? (
        <View style={{ flexDirection: "row", backgroundColor: t.color.surface2, padding: 3, borderRadius: t.radius.pill }}>
          {(["monthly", "yearly"] as const).map((value) => (
            <Pressable key={value} onPress={() => setCycle(value)} style={{ flex: 1, alignItems: "center", padding: 10, borderRadius: t.radius.pill, backgroundColor: cycle === value ? t.color.surface : "transparent" }}>
              <Text raw style={{ color: cycle === value ? t.color.ink : t.color.muted, fontFamily: t.font.family.uiBold }}>{value === "monthly" ? "Monthly" : "Yearly · save 20%"}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {[
        { name: "Free", active: !isPro, features: ["2 active jobs", "Candidate search", "Team workspace"] },
        { name: "Pro", active: isPro, features: ["Unlimited active jobs", "Featured listings", "Priority placement", "AI recruiting credits"] },
      ].map((plan) => (
        <View key={plan.name} style={{ backgroundColor: t.color.surface, borderColor: plan.active ? t.color.primary : t.color.line, borderWidth: plan.active ? 2 : 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text raw style={{ fontFamily: t.font.family.display, fontSize: t.font.size.title, color: t.color.ink }}>{plan.name}</Text>
            {plan.active ? <Text raw style={{ color: t.color.primary, fontFamily: t.font.family.uiBold }}>Current plan</Text> : null}
          </View>
          {plan.features.map((feature) => <View key={feature} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Icon name="check" size={15} color={t.color.success} /><Text raw style={{ color: t.color.ink }}>{feature}</Text></View>)}
          {plan.name === "Pro" && !isPro ? <Button label={cycle === "yearly" ? "Start Pro yearly" : "Start Pro monthly"} loading={opening} onPress={() => openBilling("checkout")} /> : null}
          {plan.name === "Free" && isPro ? <Button label="Downgrade to Free" variant="secondary" loading={opening} onPress={() => openBilling("portal")} /> : null}
        </View>
      ))}

      {isPro ? <Button label={cancelAtPeriodEnd ? "Review plan change" : "Manage subscription & invoices"} variant="secondary" loading={opening} onPress={() => openBilling("portal")} /> : null}
    </ScrollView>
  );
}
