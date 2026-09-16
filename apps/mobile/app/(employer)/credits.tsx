import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AI_FEATURES, AI_FEATURE_COST, aiFeatureLabel, planLabel } from "@talentsouq/shared";
import {
  Button, CreditGauge, ErrorState, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useEmployerCredits } from "../../src/employer/useEmployerCredits";
import { useSubscription } from "../../src/billing/useSubscription";

/**
 * Subscription & Credits — the spec's signature module (Section 8).
 * Four instrument dial gauges, one per credit type, driven by `used / total`.
 */
export default function Credits() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { balances, isLoading, isError, isRefetching, refetch } = useEmployerCredits();
  const { plan, isPaid, isTrialing, termStart, termEnd } = useSubscription();

  if (isLoading) return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}><View style={{ padding: t.screenPadding }}><SkeletonList count={2} /></View></SafeAreaView>;
  if (isError) return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}><View style={{ padding: t.screenPadding }}><ErrorState onRetry={refetch} /></View></SafeAreaView>;

  const resets = balances.find((b) => b.period_end)?.period_end;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.blockGap, paddingBottom: t.spacing.xxl }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle title="Subscription & credits" eyebrow="Intelligence" />

        <SectionCard label="Your package" icon="premium" action="Upgrade" onAction={() => router.push("/(employer)/billing")}>
          <Text raw style={{ fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
            {isPaid ? `${planLabel(plan)}${isTrialing ? ` · ${i18n.t("Trial")}` : ""}` : i18n.t("Free plan")}
          </Text>
          {/* Term start AND end, not the next renewal: on monthly installments
              the renewal is a month away while the term runs a year. */}
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginTop: 2 }}>
            {termEnd
              ? `${termStart ? `${new Date(termStart).toLocaleDateString()} – ` : ""}${new Date(termEnd).toLocaleDateString()}`
              : i18n.t("Plan changes are managed by your organization.")}
          </Text>
        </SectionCard>

        <SectionCard label="Credit balances" icon="chart">
          <View
            style={{
              flexDirection: i18n.isRTL ? "row-reverse" : "row",
              flexWrap: "wrap",
              justifyContent: "space-around",
              rowGap: t.spacing.lg,
            }}
          >
            {balances.map((b) => (
              <CreditGauge key={b.credit_type} balance={b} />
            ))}
          </View>
          {resets ? (
            <Text style={{ color: t.color.subtle, fontSize: t.font.size.micro, lineHeight: t.font.line.micro, marginTop: t.spacing.md, textAlign: "center" }}>
              {`${i18n.t("Resets")} ${new Date(resets).toLocaleDateString()}`}
            </Text>
          ) : null}
        </SectionCard>

        <SectionCard label="AI credit costs" icon="ai">
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginBottom: t.spacing.sm }}>
            What each assistant feature costs before you confirm it.
          </Text>
          <View style={{ gap: t.spacing.sm }}>
            {AI_FEATURES.map((f) => (
              <View
                key={f}
                style={{
                  flexDirection: i18n.isRTL ? "row-reverse" : "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ flex: 1, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.ink }}>{aiFeatureLabel(f)}</Text>
                <Text
                  raw
                  style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.primary, fontFamily: t.font.family.uiBold }}
                >
                  {AI_FEATURE_COST[f]}
                </Text>
              </View>
            ))}
          </View>
        </SectionCard>

        <Button label="Upgrade package" icon="premium" onPress={() => router.push("/(employer)/billing")} />
      </ScrollView>
    </SafeAreaView>
  );
}
