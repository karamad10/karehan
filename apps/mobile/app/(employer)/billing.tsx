import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Display, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSubscription } from "../../src/billing/useSubscription";

export default function Billing() {
  const t = useTheme();
  const params = useLocalSearchParams<{ status?: string }>();
  const { isLoading, isPro, isTrialing, currentPeriodEnd, cancelAtPeriodEnd, invalidate } = useSubscription();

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
        <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 8 }}>
          <Text style={{ fontFamily: t.font.family.display, fontSize: t.font.size.title }}>Your plan</Text>
          <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>Your current account includes up to 2 active job postings.</Text>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>Plan eligibility and changes are managed by your organization.</Text>
        </View>
      ) : (
        <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 8 }}>
          <Text style={{ fontFamily: t.font.family.display, fontSize: t.font.size.title }}>Pro features are active</Text>
          <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>Unlimited active job postings, featured listings, and priority placement are available on this account.</Text>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>Plan changes are managed by your organization.</Text>
        </View>
      )}
    </ScrollView>
  );
}
