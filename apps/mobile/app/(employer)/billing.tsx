import { useEffect, useState } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Display, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSubscription } from "../../src/billing/useSubscription";

export default function Billing() {
  const t = useTheme();
  const params = useLocalSearchParams<{ status?: string }>();
  const { isLoading, isPro, isTrialing, currentPeriodEnd, cancelAtPeriodEnd, startCheckout, openPortal, invalidate } = useSubscription();
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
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

  const renew = currentPeriodEnd ? new Date(currentPeriodEnd).toLocaleDateString() : null;

  const onUpgrade = async () => { setBusy(true); try { await startCheckout(cycle); } finally { setBusy(false); } };
  const onManage = async () => { setBusy(true); try { await openPortal(); } finally { setBusy(false); } };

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
        <>
          <View style={{ flexDirection: "row", backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.pill, padding: 3 }}>
            {(["monthly", "yearly"] as const).map((c) => (
              <Pressable key={c} onPress={() => setCycle(c)} style={{ flex: 1, paddingVertical: 8, borderRadius: t.radius.pill, backgroundColor: cycle === c ? t.color.primary : "transparent", alignItems: "center" }}>
                <Text style={{ color: cycle === c ? "#fff" : t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                  {c === "monthly" ? "Monthly" : "Yearly · save"}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ backgroundColor: t.color.surface, borderColor: t.color.primary, borderWidth: 1.5, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 8 }}>
            <Text style={{ fontFamily: t.font.family.display, fontSize: t.font.size.title }}>Pro · 14-day free trial</Text>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>✓ Unlimited active job postings</Text>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>✓ Featured listings — pin jobs to the top</Text>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>✓ Priority placement in search</Text>
            <Pressable disabled={busy} onPress={onUpgrade} style={{ backgroundColor: t.color.primary, borderRadius: t.radius.md, paddingVertical: 13, alignItems: "center", marginTop: 6, opacity: busy ? 0.6 : 1 }}>
              <Text style={{ color: "#fff", fontFamily: t.font.family.uiBold, fontSize: t.font.size.body }}>Start 14-day free trial</Text>
            </Pressable>
          </View>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.muted, textAlign: "center" }}>
            {"You'll be taken to Stripe's secure checkout. Cancel anytime — no charge during the trial."}
          </Text>
        </>
      ) : (
        <Pressable disabled={busy} onPress={onManage} style={{ borderColor: t.color.primary, borderWidth: 1.5, borderRadius: t.radius.md, paddingVertical: 13, alignItems: "center", opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: t.color.primary, fontFamily: t.font.family.uiBold, fontSize: t.font.size.body }}>Manage billing &amp; invoices</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
