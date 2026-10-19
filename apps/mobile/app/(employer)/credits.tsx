import { useState } from "react";
import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  AI_FEATURES, AI_FEATURE_COST, aiFeatureLabel, creditPeriodOf, planLabel,
  TOPUP_PACKS, topupPackLabel,
} from "@talentsouq/shared";
import {
  Button, CreditGauge, ErrorState, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDate } from "../../src/lib/formatDate";
import { useEmployerCredits } from "../../src/employer/useEmployerCredits";
import { useSubscription } from "../../src/billing/useSubscription";
import { useOrganization } from "../../src/employer/useOrganization";
import { supabase } from "../../src/lib/supabase";
import { functionErrorMessage } from "../../src/lib/functionError";
import * as WebBrowser from "expo-web-browser";
import { inAppPurchases } from "../../src/billing/purchases";
import { errorText } from "../../src/lib/userError";

/**
 * Subscription & Credits — the spec's signature module (Section 8).
 * Four instrument dial gauges, one per credit type, driven by `used / total`.
 */
export default function Credits() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { balances, isLoading, isError, isRefetching, refetch, invalidate } = useEmployerCredits();
  const { plan, isPaid, isTrialing, termStart, termEnd } = useSubscription();
  const { allows } = useOrganization();
  const [buying, setBuying] = useState<string | null>(null);

  /**
   * Buy a pay-as-you-go pack.
   *
   * The credits are granted by the Stripe webhook, not here — a checkout that
   * is opened and abandoned must not add anything — so the balance updates a
   * moment after the browser closes rather than instantly.
   */
  const buyTopup = async (packId: string) => {
    setBuying(packId);
    try {
      const { data, error } = await supabase.functions.invoke("create-topup-session", {
        body: { pack: packId },
      });
      if (error) throw new Error(await functionErrorMessage(error));
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error("The checkout page could not be opened.");
      await WebBrowser.openAuthSessionAsync(url, "talentsouq://billing");
      invalidate();
    } catch (e) {
      Alert.alert(i18n.t("Couldn't start checkout"), errorText(e, i18n.t));
    } finally {
      setBuying(null);
    }
  };

  if (isLoading) return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}><View style={{ padding: t.screenPadding }}><SkeletonList count={2} /></View></SafeAreaView>;
  if (isError) return <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}><View style={{ padding: t.screenPadding }}><ErrorState onRetry={refetch} /></View></SafeAreaView>;

  // Two cadences, two dates. The old single "Resets" line took whichever
  // balance happened to come first — the yearly job allowance — and printed its
  // term end under the monthly CV-search dial as if that were when it refilled.
  const monthlyReset = balances.find((b) => b.period_end && creditPeriodOf(b) === "month")?.period_end;
  const yearlyReset = balances.find((b) => b.period_end && creditPeriodOf(b) === "year")?.period_end;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.blockGap, paddingBottom: t.spacing.xxl }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle title="Subscription & credits" eyebrow="Intelligence" />

        <SectionCard
          label="Your package"
          icon="premium"
          action={inAppPurchases() ? "Upgrade" : undefined}
          onAction={inAppPurchases() ? () => router.push("/(employer)/billing") : undefined}
        >
          <Text raw style={{ fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
            {isPaid ? `${planLabel(plan)}${isTrialing ? ` · ${i18n.t("Trial")}` : ""}` : i18n.t("Free plan")}
          </Text>
          {/* Term start AND end, not the next renewal: on monthly installments
              the renewal is a month away while the term runs a year. */}
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginTop: 2 }}>
            {termEnd
              ? `${termStart ? `${formatDate(termStart, i18n.language)} – ` : ""}${formatDate(termEnd, i18n.language)}`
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
          {monthlyReset || yearlyReset ? (
            <Text style={{ color: t.color.subtle, fontSize: t.font.size.micro, lineHeight: t.font.line.micro, marginTop: t.spacing.md, textAlign: "center" }}>
              {[
                monthlyReset ? i18n.t("Monthly balances reset {date}", { date: formatDate(monthlyReset, i18n.language) }) : null,
                yearlyReset ? i18n.t("Yearly balances reset {date}", { date: formatDate(yearlyReset, i18n.language) }) : null,
              ].filter(Boolean).join("\n")}
            </Text>
          ) : null}
        </SectionCard>

        {/* Pay-as-you-go: "buy extra searches/unlocks without upgrading
            tiers — useful for a one-off busy month." Top-ups never expire at a
            window roll, which is the whole point of buying them. */}
        {isPaid && allows("org.manage_billing") && inAppPurchases() ? (
          <SectionCard label="Need more this month?" icon="premium">
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: t.spacing.sm }}>
              Top-ups are added straight to your balance and stay there — they do not reset at the end of the period.
            </Text>
            <View style={{ gap: t.spacing.sm }}>
              {TOPUP_PACKS.map((pack) => (
                <Button
                  key={pack.id}
                  label={i18n.t("Buy {pack}", { pack: i18n.t(topupPackLabel(pack)) })}
                  variant="secondary"
                  loading={buying === pack.id}
                  onPress={() => buyTopup(pack.id)}
                />
              ))}
            </View>
          </SectionCard>
        ) : null}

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

        {inAppPurchases() ? (
          <Button label="Upgrade package" icon="premium" onPress={() => router.push("/(employer)/billing")} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
