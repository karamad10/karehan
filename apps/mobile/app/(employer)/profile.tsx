import { ScrollView, View, Alert } from "react-native";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Screen, Text, SectionCard, SegmentedControl, SkeletonList, Button, InfoRows, SettingsRow } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useFollowCounts } from "../../src/profile/usePublicProfile";
import { ProfileHero } from "../../src/profile/ProfileHero";
import { COMPANY_INDUSTRIES, COMPANY_SIZES, companySizeLabel } from "../../src/employer/companyOptions";
import { useQuickPick } from "../../src/profile/useQuickPick";
import { supabase } from "../../src/lib/supabase";
import { AboutBlock } from "../../src/profile/AboutBlock";
import { formatLocation } from "@talentsouq/shared";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "../../src/theme/ThemeSwitcher";
import { DesignLab } from "../../src/theme/DesignLab";
import { useI18n } from "../../src/i18n/useI18n";
import { SignOutEverywhereButton } from "../../src/auth/SignOutEverywhereButton";
import { accountManagerMailto, ACCOUNT_MANAGER_EMAIL, LINKS, openInApp, openMail } from "../../src/lib/links";
import { useSubscription } from "../../src/billing/useSubscription";
import { useOrganization } from "../../src/employer/useOrganization";

/** Company facts in one pane; billing, settings and legal in the other. */
const TABS = [
  { value: "company", label: "Company" },
  { value: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export default function EmployerProfile() {
  const t = useTheme();
  const router = useRouter();
  const { signOut, deleteAccount, userId } = useAuth();
  const { t: translate } = useI18n();
  const { data, isLoading, invalidate, uid: orgId } = useEmployerProfile();
  const quick = useQuickPick(() => invalidate());
  const counts = useFollowCounts(userId ?? undefined);
  const [tab, setTab] = useState<Tab>("company");
  // Premium sells a "dedicated account manager" (bundle spec 2.5). It was a
  // line on the pricing card and nothing else — nowhere in the app told a
  // paying customer how to actually reach one.
  const { hasAccountManager } = useSubscription();
  const { organizationId } = useOrganization();
  // Reset the Profile tab to the top on focus (audit #12).
  const scrollRef = useRef<ScrollView>(null);
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  const selectTab = useCallback((next: Tab) => {
    setTab(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const confirmDelete = () =>
    Alert.alert(
      translate("Delete your account?"),
      translate("This permanently removes your company profile, job postings, and subscription. This cannot be undone."),
      [
        { text: translate("Cancel"), style: "cancel" },
        {
          text: translate("Delete"),
          style: "destructive",
          onPress: async () => {
            const { error } = await deleteAccount();
            if (error) Alert.alert(translate("Couldn't delete account"), error);
          },
        },
      ],
    );

  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  const c: any = data ?? {};
  // Essentials remaining for the company-setup wizard CTA.
  const companyLeft = [!c.company_name, !c.description, !(c.contact_email || c.contact_phone)].filter(Boolean).length;
  return (
    <TabScreen
      title="Profile"
      eyebrow="Account"
      notifTo="/(employer)/notifications"
      messagesTo="/(employer)/messages"
      scrollRef={scrollRef}
    >
      {quick.sheet}
      <ProfileHero
        name={c.company_name ?? translate("Your company")}
        avatarUrl={c.logo_url}
        logo
        bio={c.description}
        onEditBio={() => router.push("/(employer)/c-about")}
        roleLabel={translate("Employer")}
        subtitle={[c.industry ? translate(c.industry) : null, companySizeLabel(c.size, translate)].filter(Boolean).join(" · ") || null}
        location={c.hq_location}
        followers={counts.data?.followers ?? 0}
        following={counts.data?.following ?? 0}
        onFollowers={() => router.push({ pathname: "/(employer)/follows-list", params: { id: userId ?? "", kind: "followers" } })}
        onFollowing={() => router.push({ pathname: "/(employer)/follows-list", params: { id: userId ?? "", kind: "following" } })}
      />

      {companyLeft ? (
        <Button
          label={translate("Complete your company · {count} left", { count: companyLeft })}
          icon="company"
          onPress={() => router.push("/(employer)/company-setup")}
        />
      ) : null}

      <SegmentedControl options={TABS} value={tab} onChange={selectTab} />

      {tab === "company" ? (
        <>
          {t.design !== "refresh" ? (
            <AboutBlock icon="company" text={c.description} emptyText="Describe your company." onEdit={() => router.push("/(employer)/c-about")} />
          ) : null}
          <SectionCard
            label="Company details"
            icon="doc"
            action="Edit"
            onAction={() => router.push("/(employer)/c-details")}
          >
            {c.industry || c.size || c.hq_location || c.website ? (
              <InfoRows
                rows={[
                  {
                    label: "Industry",
                    value: c.industry ? translate(c.industry) : null,
                    emptyText: "Add",
                    onPress: () =>
                      quick.open({
                        title: translate("Industry"),
                        selected: c.industry,
                        options: COMPANY_INDUSTRIES.map((v) => ({ value: v, label: translate(v) })),
                        save: (v) => supabase.from("employer_profiles").update({ industry: v }).eq("profile_id", orgId!).then((r) => ({ error: r.error })),
                      }),
                  },
                  {
                    label: "Company size",
                    value: companySizeLabel(c.size, translate),
                    emptyText: "Add",
                    onPress: () =>
                      quick.open({
                        title: translate("Company size"),
                        selected: c.size,
                        options: COMPANY_SIZES.map((v) => ({ value: v, label: companySizeLabel(v, translate) ?? v })),
                        save: (v) => supabase.from("employer_profiles").update({ size: v }).eq("profile_id", orgId!).then((r) => ({ error: r.error })),
                      }),
                  },
                  { label: "Headquarters", value: c.hq_location ? formatLocation(c.hq_location) : null },
                  {
                    label: "Website",
                    value: c.website ? String(c.website).replace(/^https?:\/\//i, "").replace(/\/$/, "") : null,
                    href: c.website ? (/^https?:\/\//i.test(c.website) ? c.website : `https://${c.website}`) : undefined,
                  },
                ]}
              />
            ) : (
              <Text style={{ color: t.color.muted }}>Add company details.</Text>
            )}
          </SectionCard>
          <SectionCard label="Contact" icon="message" action="Edit" onAction={() => router.push("/(employer)/c-contact")}>
            {c.contact_name || c.contact_email || c.contact_phone ? (
              <InfoRows
                rows={[
                  { icon: "person", value: c.contact_name },
                  { icon: "mail", value: c.contact_email, href: c.contact_email ? `mailto:${c.contact_email}` : undefined },
                  { icon: "phone", value: c.contact_phone, href: c.contact_phone ? `tel:${String(c.contact_phone).replace(/\s+/g, "")}` : undefined },
                ]}
              />
            ) : (
              <Text style={{ color: t.color.muted }}>Add a contact.</Text>
            )}
          </SectionCard>
          <SectionCard label="Verification" icon="verified">
            <Text
              style={{
                color: c.email_domain_verified ? t.color.successDeep : t.color.muted,
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
              }}
            >
              {c.email_domain_verified
                ? "✓ Business email domain verified"
                : "Not verified yet — verification coming later."}
            </Text>
          </SectionCard>
        </>
      ) : (
        <>
          <SectionCard label="Subscription" icon="billing" action="Open" onAction={() => router.push("/(employer)/billing")}>
            <Text style={{ color: t.color.ink }}>View your organization plan and available features.</Text>
          </SectionCard>
          {hasAccountManager ? (
            <SectionCard label="Your account manager" icon="person">
              <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
                Premium includes a named point of contact for hiring support, billing and escalations.
              </Text>
              <Button
                label="Email your account manager"
                icon="message"
                variant="secondary"
                onPress={async () => {
                  const opened = await openMail(accountManagerMailto(organizationId));
                  if (!opened) {
                    Alert.alert(
                      translate("No mail app found"),
                      translate("Write to {email}", { email: ACCOUNT_MANAGER_EMAIL }),
                    );
                  }
                }}
              />
            </SectionCard>
          ) : null}

          {/* Section 9 — Account Settings. Flat, chevron-navigated list per the
              spec. "Integrations" is the one inert row — no provider is wired —
              and is shown disabled rather than omitted so the IA matches the
              spec and the gap is visible instead of silent. */}
          <SectionCard label="Account settings" icon="settings">
            <View style={{ gap: 2 }}>
              <SettingsRow icon="news" label="My Posts" onPress={() => router.push("/(employer)/my-posts")} />
              <SettingsRow icon="company" label="Company Profile" onPress={() => router.push("/(employer)/company-setup")} />
              <SettingsRow icon="people" label="Users & Permissions" onPress={() => router.push("/(employer)/members")} />
              <SettingsRow icon="billing" label="Billing & Invoices" onPress={() => router.push("/(employer)/billing")} />
              <SettingsRow icon="premium" label="Subscription & Credits" onPress={() => router.push("/(employer)/credits")} />
              <SettingsRow icon="ai" label="AI Response Manager" onPress={() => router.push("/(employer)/response-manager")} />
              <SettingsRow icon="shield" label="Security Settings" onPress={() => router.push("/(auth)/forgot-password")} />
              <SettingsRow icon="plug" label="Integrations" note="Not available yet" />
              <SettingsRow icon="bell" label="Notifications" onPress={() => router.push("/(employer)/notification-settings")} />
              <SettingsRow icon="block" label="Blocked users" onPress={() => router.push("/(employer)/blocked-users")} />
              <SettingsRow icon="info" label="About TalentSouq" onPress={() => router.push("/(employer)/about")} />
            </View>
          </SectionCard>

          <SectionCard label="Preferences" icon="settings">
            <View style={{ gap: t.spacing.ms }}>
              <LanguageSwitcher />
              <ThemeSwitcher />
            </View>
          </SectionCard>

          <DesignLab />

          <SectionCard label="Legal" icon="doc">
            <View style={{ gap: t.spacing.sm }}>
              <Text
                style={{ color: t.color.primary, fontSize: t.font.size.body }}
                onPress={() => openInApp(LINKS.privacy)}
              >
                {translate("Privacy Policy")}
              </Text>
              <Text
                style={{ color: t.color.primary, fontSize: t.font.size.body }}
                onPress={() => openInApp(LINKS.terms)}
              >
                {translate("Terms of Service")}
              </Text>
            </View>
          </SectionCard>

          <SectionCard label="Account" icon="person">
            <View style={{ gap: t.spacing.ms }}>
              <Button label="Sign out" icon="signout" variant="secondary" onPress={signOut} />
              <SignOutEverywhereButton />
              <Button label="Delete account" icon="trash" variant="destructive" onPress={confirmDelete} />
            </View>
          </SectionCard>
        </>
      )}
    </TabScreen>
  );
}

/** One chevron-navigated row in the Account Settings list (spec Section 9). */
