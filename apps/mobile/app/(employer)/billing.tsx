import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  formatAed, isPackagePlan, isSoloPlan, planLabel, plansFor, priceFor, upfrontSaving,
  type AccountKind, type BillingMode, type Plan,
} from "@talentsouq/shared";
import { Button, Display, FormNotice, Icon, SegmentedControl, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSubscription } from "../../src/billing/useSubscription";
import { inAppPurchases } from "../../src/billing/purchases";
import { useOrganization } from "../../src/employer/useOrganization";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { supabase } from "../../src/lib/supabase";
import { functionErrorMessage } from "../../src/lib/functionError";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDate } from "../../src/lib/formatDate";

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
  // Only what the app really does: no matching levels, analytics or priority
  // support until those exist.
  starter: [
    "3 active jobs",
    "30 candidate unlocks a month",
    "25 AI credits a month",
    "200 CV searches a month",
    "1 user login",
  ],
  professional: [
    "10 active jobs",
    "100 candidate unlocks a month",
    "75 AI credits a month",
    "1,000 CV searches a month",
    "3 user logins",
  ],
  business: [
    "25 active jobs",
    "300 candidate unlocks a month",
    "150 AI credits a month",
    "Unlimited CV search",
    "5 user logins",
  ],
  // Retired: shown only to an account that is still on it.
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
  // Independent recruiter tiers: monthly, one seat, search and unlock only.
  // (docs/specs/freelance-recruiter-subscription.md)
  solo_starter: [
    "20 candidate searches a month",
    "15 candidate unlocks a month",
    "15 CV downloads a month",
    "Save searches & message candidates",
    "Cancel any month",
  ],
  solo_growth: [
    "60 candidate searches a month",
    "50 candidate unlocks a month",
    "50 CV downloads a month",
    "Unused allowance carries over one month",
    "Cancel any month",
  ],
  solo_pro: [
    "Unlimited candidate searches",
    "150 candidate unlocks a month",
    "150 CV downloads a month",
    "Unused allowance carries over one month",
    "Cancel any month",
  ],
};

/** Job posting, seats and branding are company-account capabilities. */
const SOLO_EXCLUDES = "Posting jobs and team seats need a company account.";

/** Where Stripe's https return page sends the customer back to. */
const RETURN_SCHEME = "talentsouq://billing";

/**
 * What the tier costs, as a buyer reads it.
 *
 * The screen previously listed six tiers with no price anywhere on it, so the
 * only way to find out what a plan cost was to start a checkout.
 */
function PriceLine({ tier, mode, solo }: { tier: Plan; mode: BillingMode; solo: boolean }) {
  const t = useTheme();
  const i18n = useI18n();
  const amount = priceFor(tier, mode);
  if (tier === "free") {
    return (
      <View style={{ gap: 2 }}>
        <Text raw style={{ fontFamily: t.font.family.display, fontSize: t.font.size.display, lineHeight: t.font.line.display, color: t.color.ink }}>
          {i18n.t("Free")}
        </Text>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>No card needed</Text>
      </View>
    );
  }
  if (amount == null) return null;
  const perMonth = solo || mode === "installments";
  const saving = solo ? null : upfrontSaving(tier);
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
        <Text raw style={{ fontFamily: t.font.family.display, fontSize: t.font.size.display, lineHeight: t.font.line.display, color: t.color.ink }}>
          {formatAed(amount)}
        </Text>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {perMonth ? "per month" : "per year"}
        </Text>
      </View>
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
        {perMonth ? "Billed monthly · cancel any month" : "One payment, covers 12 months"}
      </Text>
      {!solo && mode === "upfront" && saving ? (
        <Text
          raw
          style={{
            alignSelf: "flex-start",
            marginTop: 4,
            color: t.color.successDeep,
            backgroundColor: t.color.successTint,
            overflow: "hidden",
            borderRadius: t.radius.xs,
            paddingHorizontal: t.spacing.sm,
            paddingVertical: 4,
            fontSize: t.font.size.micro,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {i18n.t("Saves {amount} a year", { amount: formatAed(saving) })}
        </Text>
      ) : null}
    </View>
  );
}

export default function Billing() {
  const t = useTheme();
  const i18n = useI18n();
  const params = useLocalSearchParams<{ status?: string }>();
  const {
    isLoading, plan, isPaid, isTrialing,
    termStart, termEnd, currentPeriodEnd, billingMode, cancelAtPeriodEnd, invalidate,
    upgradesTo, downgradesTo,
  } = useSubscription();
  // Only an owner or admin holds `org.manage_billing`. The edge functions
  // refuse anyone else, so offering the buttons would only produce a 403 the
  // user could do nothing about.
  const { allows } = useOrganization();
  const canManageBilling = allows("org.manage_billing");
  // Which product family this account buys from. An individual recruiter is
  // never shown the 12-month company bundles and vice versa: they are different
  // products, not tiers of one.
  const employer = useEmployerProfile();
  const accountKind: AccountKind =
    ((employer.data as { account_kind?: AccountKind } | null)?.account_kind) ?? "company";
  const solo = accountKind === "individual";
  // An account on a retired plan still sees what it has.
  const offered = plansFor(accountKind);
  const tiers = isPaid && !offered.includes(plan) ? [plan, ...offered] : offered;
  const monthlyNoTerm = solo || (isPackagePlan(plan) && billingMode !== "upfront");
  const [mode, setMode] = useState<BillingMode>("upfront");
  const [busy, setBusy] = useState(false);
  // Which tier's full feature list is open. The cards show the headline
  // features and expand on tap: six tiers fully expanded is a screen no one
  // reads, and collapsed-by-default is what makes them comparable at a glance.
  const [openTier, setOpenTier] = useState<Plan | null>(null);

  useEffect(() => {
    if (params.status) invalidate();
    // Refresh subscription state when returning from Stripe; invalidate is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.status]);

  if (isLoading) {
    return (
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.screenPadding }}>
        <SkeletonList count={2} />
      </ScrollView>
    );
  }

  // On iOS the screen is read-only: the plan and what it includes, nothing to buy (see purchases.ts).
  const canBuy = canManageBilling && inAppPurchases();
  const date = (iso: string | null) => formatDate(iso, i18n.language) || null;
  const started = date(termStart);
  const ends = date(termEnd);
  const plan_ = (tier: Plan) => i18n.t(planLabel(tier));
  const failure = (error: unknown) => (error instanceof Error ? error.message : i18n.t("Please try again."));

  const call = async (fn: string, body: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.functions.invoke(fn, { body });
    // The billing functions answer with a reason worth reading — "you are
    // already on premium", "close some vacancies first", "you need an active
    // subscription before buying a top-up". Rethrowing the raw error showed
    // "Edge Function returned a non-2xx status code" in its place.
    if (error) throw new Error(await functionErrorMessage(error));
    return data as Record<string, unknown> | null;
  };

  const startCheckout = async (tier: Plan) => {
    if (tier === "free") return;
    setBusy(true);
    try {
      const data = await call("create-checkout-session", { tier, mode });
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error(i18n.t("The checkout page could not be opened."));
      // openAuthSessionAsync, not openBrowserAsync: Stripe returns to an https
      // page that bounces back to `talentsouq://billing`, and only the auth
      // session dismisses the browser itself when that redirect fires.
      await WebBrowser.openAuthSessionAsync(url, RETURN_SCHEME);
      invalidate();
    } catch (error) {
      Alert.alert(i18n.t("Couldn't start checkout"), failure(error));
    } finally { setBusy(false); }
  };

  const openPortal = async () => {
    setBusy(true);
    try {
      const data = await call("create-portal-session");
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error(i18n.t("The billing page could not be opened."));
      await WebBrowser.openAuthSessionAsync(url, RETURN_SCHEME);
      invalidate();
    } catch (error) {
      Alert.alert(i18n.t("Couldn't open billing"), failure(error));
    } finally { setBusy(false); }
  };

  /**
   * Move to another tier in the same family, prorated by Stripe.
   *
   * One handler for both directions; which is which is decided by `upgradesTo` / `downgradesTo`, not here.
   */
  const changeTier = (tier: Plan) => {
    const down = downgradesTo.includes(tier);
    Alert.alert(
      i18n.t("Move to {plan}", { plan: plan_(tier) }),
      i18n.t(
        down
          ? "Your allowances drop to the smaller package and Stripe credits the difference for the rest of this month. Anything you have already used stays used."
          : monthlyNoTerm
            ? "Your new allowances apply immediately. Stripe charges the difference for the rest of this month."
            : "Your current term keeps running and your usage so far carries over. Stripe will charge the difference for the rest of the term.",
      ),
      [
        { text: i18n.t("Cancel"), style: "cancel" },
        {
          text: i18n.t("Confirm"),
          onPress: async () => {
            setBusy(true);
            try {
              await call("upgrade-subscription", { tier });
              invalidate();
              Alert.alert(i18n.t("You're on {plan}", { plan: plan_(tier) }), i18n.t("Your allowances have been updated."));
            } catch (error) {
              Alert.alert(i18n.t("Couldn't change your plan"), failure(error));
            } finally { setBusy(false); }
          },
        },
      ],
    );
  };

  const cancel = () => {
    Alert.alert(
      i18n.t("End subscription"),
      monthlyNoTerm
        ? i18n.t("Your plan stays active until {date} and will not renew.", {
            date: date(currentPeriodEnd) ?? i18n.t("the end of the month"),
          })
        : billingMode === "installments" && ends
          ? i18n.t("Both bundles run a fixed 12-month term. Billing continues monthly until {date}, and the plan ends then.", { date: ends })
          : i18n.t("Your plan stays active until {date} and will not renew.", {
              date: ends ?? i18n.t("the end of the term"),
            }),
      [
        { text: i18n.t("Keep plan"), style: "cancel" },
        {
          text: i18n.t("End subscription"),
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await call("cancel-subscription");
              invalidate();
            } catch (error) {
              Alert.alert(i18n.t("Couldn't cancel"), failure(error));
            } finally { setBusy(false); }
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}>
      <Display style={{ fontSize: t.font.size.display }}>Plans &amp; billing</Display>

      {/* Current term. The spec requires the start and end date to be visible,
          not just the next renewal — with monthly installments those differ. */}
      <View style={{ borderRadius: t.radius.lg, padding: t.spacing.md, backgroundColor: isPaid ? t.color.primary : t.color.surface, borderWidth: isPaid ? 0 : 1, borderColor: t.color.line }}>
        <Text raw style={{ color: isPaid ? t.color.onPrimary : t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>
          {isPaid ? `${plan_(plan)}${isTrialing ? ` · ${i18n.t("Trial")}` : ""}` : i18n.t("Free plan")}
        </Text>
        <Text raw style={{ color: isPaid ? t.color.onPrimary : t.color.muted, opacity: isPaid ? 0.88 : 1, fontSize: t.font.size.meta, marginTop: 3 }}>
          {isPaid
            ? monthlyNoTerm
              // Monthly, so there is no 12-month term to show — what matters is
              // when it renews, or when it stops.
              ? i18n.t(cancelAtPeriodEnd ? "Ends {date}" : "Renews {date}", { date: date(currentPeriodEnd) ?? "" })
              : `${started ? `${started} – ` : ""}${ends ?? ""}${cancelAtPeriodEnd ? ` · ${i18n.t("ends, will not renew")}` : ""}`
            : i18n.t(solo ? "Pick a package to start searching" : "Up to 2 active jobs · no featured listings")}
        </Text>
        {isPaid && billingMode && !solo ? (
          <Text style={{ color: isPaid ? t.color.onPrimary : t.color.muted, opacity: isPaid ? 0.88 : 1, fontSize: t.font.size.meta, marginTop: 2 }}>
            {billingMode === "installments" ? "Billed monthly over a 12-month term" : "Paid upfront for 12 months"}
          </Text>
        ) : null}
      </View>

      {!canManageBilling ? (
        <FormNotice
          tone="info"
          title="Billing is managed by an owner or admin"
          message="You can see the company's plan and what it includes, but only an owner or admin can change it."
        />
      ) : null}

      {/* Shown whenever there is still something to buy — including to an
          account that already pays, where the cost of moving up is the
          decision being made. */}
      {!inAppPurchases() ? (
        <FormNotice
          tone="info"
          title="Plan changes aren't available in the app"
          message="Here you can see your company's plan and what it includes."
        />
      ) : null}

      {canBuy && !solo && (!isPaid || upgradesTo.length > 0) ? (
        <View style={{ gap: 6 }}>
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: "upfront", label: "Yearly" },
              { value: "installments", label: "Monthly" },
            ]}
          />
          <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
            Pay monthly and cancel any month, or pay for the year and save two months.
          </Text>
        </View>
      ) : null}

      {solo ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {SOLO_EXCLUDES}
        </Text>
      ) : null}

      {tiers.map((tier, index) => {
        const active = plan === tier;
        const features = TIER_FEATURES[tier];
        const open = openTier === tier;
        // Collapsed cards show enough to compare and no more. Four lines is
        // where the cards stop
        // being readable side by side.
        const shown = open ? features : features.slice(0, 4);
        // What the next tier up adds, so a buyer can see what they are giving
        // up by staying here rather than having to scroll back and forth.
        const next = tiers[index + 1];
        const missing = next ? TIER_FEATURES[next].filter((f) => !features.includes(f)) : [];
        const popular = tier === "professional" || tier === "solo_growth";
        return (
          <Pressable
            key={tier}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpenTier(open ? null : tier)}
            style={{
              backgroundColor: t.color.surface,
              borderColor: active ? t.color.primary : open ? t.color.focus : t.color.line,
              borderWidth: active || open ? 2 : 1,
              borderRadius: t.radius.lg,
              padding: t.spacing.md,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.sm, flex: 1, minWidth: 0 }}>
                <Text raw style={{ fontFamily: t.font.family.display, fontSize: t.font.size.lg, color: t.color.ink }}>
                  {plan_(tier)}
                </Text>
                {popular && !active ? (
                  <Text
                    style={{
                      color: t.color.accentDeep,
                      backgroundColor: t.color.accentTint,
                      overflow: "hidden",
                      borderRadius: t.radius.xs,
                      paddingHorizontal: t.spacing.sm,
                      paddingVertical: 4,
                      fontSize: t.font.size.micro,
                      fontFamily: t.font.family.uiBold,
                    }}
                  >
                    Most popular
                  </Text>
                ) : null}
              </View>
              {active ? (
                <Text style={{ color: t.color.primary, fontFamily: t.font.family.uiBold, fontSize: t.font.size.meta }}>
                  Current plan
                </Text>
              ) : null}
            </View>

            {inAppPurchases() ? <PriceLine tier={tier} mode={mode} solo={solo} /> : null}

            <View style={{ height: 1, backgroundColor: t.color.line }} />

            {shown.map((feature) => (
              <View key={feature} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Icon name="check" size={t.icon.sm} color={t.color.success} />
                <Text raw style={{ color: t.color.ink, flex: 1 }}>{i18n.t(feature)}</Text>
              </View>
            ))}

            {/* Only while expanded: what this tier does not include. Shown as
                the next tier's wording verbatim so the two lists line up. */}
            {open && missing.length > 0 ? (
              <View style={{ gap: 8, marginTop: 2 }}>
                <Text raw style={{ color: t.color.subtle, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
                  {i18n.t("Not included — needs {plan}", { plan: plan_(next!) })}
                </Text>
                {missing.map((feature) => (
                  <View key={feature} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Icon name="lock" size={t.icon.xs} color={t.color.subtle} />
                    <Text raw style={{ color: t.color.subtle, flex: 1 }}>{i18n.t(feature)}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {features.length > 4 || missing.length > 0 ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icon name={open ? "chevronDown" : "next"} size={t.icon.xs} color={t.color.primaryDeep} />
                <Text style={{ color: t.color.primaryDeep, fontFamily: t.font.family.uiBold, fontSize: t.font.size.meta }}>
                  {open ? "Show less" : "See everything included"}
                </Text>
              </View>
            ) : null}

            {tier !== "free" && !isPaid && canBuy ? (
              <Button
                label={i18n.t(
                  isSoloPlan(tier) || mode === "installments" ? "Start {plan} · monthly" : "Start {plan}",
                  { plan: plan_(tier) },
                )}
                loading={busy}
                onPress={() => startCheckout(tier)}
              />
            ) : null}
            {isPaid && canBuy && upgradesTo.includes(tier) ? (
              <Button label={i18n.t("Move to {plan}", { plan: plan_(tier) })} loading={busy} onPress={() => changeTier(tier)} />
            ) : null}
            {isPaid && canBuy && downgradesTo.includes(tier) ? (
              <Button
                label={i18n.t("Move to {plan}", { plan: plan_(tier) })}
                variant="secondary"
                loading={busy}
                onPress={() => changeTier(tier)}
              />
            ) : null}
          </Pressable>
        );
      })}

      {isPaid && canManageBilling ? (
        <>
          {/* The Stripe portal can change the plan, so it is a purchase surface too. Ending a plan is not. */}
          {inAppPurchases() ? (
            <Button label="Payment method & invoices" variant="secondary" loading={busy} onPress={openPortal} />
          ) : null}
          {!cancelAtPeriodEnd ? (
            <Button label="End subscription" variant="ghost" loading={busy} onPress={cancel} />
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}
