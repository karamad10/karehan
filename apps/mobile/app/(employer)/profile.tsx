import { ScrollView, View, Alert, Pressable } from "react-native";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Screen, Text, SectionCard, SegmentedControl, SkeletonList, Button, Icon } from "../../src/ui";
import type { IconName } from "../../src/ui/Icon";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useFollowCounts } from "../../src/profile/usePublicProfile";
import { ProfileHero } from "../../src/profile/ProfileHero";
import { companySizeLabel } from "../../src/employer/companyOptions";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "../../src/theme/ThemeSwitcher";
import { DesignLab } from "../../src/theme/DesignLab";
import { useI18n } from "../../src/i18n/useI18n";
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
  const { data, isLoading } = useEmployerProfile();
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
      <ProfileHero
        name={c.company_name ?? translate("Your company")}
        avatarUrl={c.logo_url}
        logo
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
          <Button label="My Posts" icon="news" variant="secondary" onPress={() => router.push("/(employer)/my-posts")} />
          <SectionCard label="About" icon="company" action="Edit" onAction={() => router.push("/(employer)/c-about")}>
            <Text raw style={{ color: t.color.ink }}>{c.description ?? translate("Describe your company.")}</Text>
          </SectionCard>
          <SectionCard
            label="Company details"
            icon="doc"
            action="Edit"
            onAction={() => router.push("/(employer)/c-details")}
          >
            <Text style={{ color: t.color.ink }}>
              {[
                c.industry && `Industry: ${c.industry}`,
                c.size && `Size: ${companySizeLabel(c.size, translate)}`,
                c.hq_location && `HQ: ${c.hq_location}`,
                c.website && `Web: ${c.website}`,
              ]
                .filter(Boolean)
                .join("\n") || "Add company details."}
            </Text>
          </SectionCard>
          <SectionCard label="Contact" icon="message" action="Edit" onAction={() => router.push("/(employer)/c-contact")}>
            <Text style={{ color: t.color.ink }}>
              {[c.contact_name, c.contact_email, c.contact_phone].filter(Boolean).join("\n") ||
                "Add a contact."}
            </Text>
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
              <SettingsRow icon="company" label="Company Profile" onPress={() => router.push("/(employer)/company-setup")} />
              <SettingsRow icon="people" label="Users & Permissions" onPress={() => router.push("/(employer)/members")} />
              <SettingsRow icon="billing" label="Billing & Invoices" onPress={() => router.push("/(employer)/billing")} />
              <SettingsRow icon="premium" label="Subscription & Credits" onPress={() => router.push("/(employer)/credits")} />
              <SettingsRow icon="ai" label="AI Response Manager" onPress={() => router.push("/(employer)/response-manager")} />
              <SettingsRow icon="shield" label="Security Settings" onPress={() => router.push("/(auth)/forgot-password")} />
              <SettingsRow icon="plug" label="Integrations" note="Not available yet" />
              <SettingsRow icon="bell" label="Notifications" onPress={() => router.push("/(employer)/notification-settings")} />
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
              <Button label="Delete account" icon="trash" variant="destructive" onPress={confirmDelete} />
            </View>
          </SectionCard>
        </>
      )}
    </TabScreen>
  );
}

/** One chevron-navigated row in the Account Settings list (spec Section 9). */
function SettingsRow({
  icon, label, onPress, note,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  note?: string;
}) {
  const t = useTheme();
  const { t: translate, isRTL } = useI18n();
  const disabled = !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: t.spacing.ms,
        paddingVertical: t.spacing.ms,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={t.icon.sm} color={t.color.muted} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text raw style={{ fontSize: t.font.size.body, color: t.color.ink, fontFamily: t.font.family.ui }}>
          {translate(label)}
        </Text>
        {note ? (
          <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{translate(note)}</Text>
        ) : null}
      </View>
      {disabled ? null : (
        <Icon name="next" size={t.icon.xs} color={t.color.muted} />
      )}
    </Pressable>
  );
}
