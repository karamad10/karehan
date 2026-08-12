import { ScrollView, View, Alert } from "react-native";
import { useCallback, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Screen, Text, PageTitle, SectionCard, SkeletonList, Button } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useFollowCounts } from "../../src/profile/usePublicProfile";
import { ProfileHero } from "../../src/profile/ProfileHero";
import { AiMatchCard } from "../../src/profile/AiMatchCard";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "../../src/theme/ThemeSwitcher";
import { useI18n } from "../../src/i18n/useI18n";
import { LINKS, openInApp } from "../../src/lib/links";

export default function EmployerProfile() {
  const t = useTheme();
  const router = useRouter();
  const { signOut, deleteAccount, userId } = useAuth();
  const { t: translate } = useI18n();
  const { data, isLoading } = useEmployerProfile();
  const counts = useFollowCounts(userId ?? undefined);
  // Reset the Profile tab to the top on focus (audit #12).
  const scrollRef = useRef<ScrollView>(null);
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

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
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <PageTitle title="Profile" eyebrow="Account" right={<NotificationBellButton to="/(employer)/notifications" />} />
      <ProfileHero
        name={c.company_name ?? translate("Your company")}
        avatarUrl={c.logo_url}
        roleLabel={translate("Employer")}
        subtitle={[c.industry, c.size].filter(Boolean).join(" · ") || null}
        location={c.hq_location}
        followers={counts.data?.followers ?? 0}
        following={counts.data?.following ?? 0}
        onFollowers={() => router.push({ pathname: "/(employer)/follows-list", params: { id: userId ?? "", kind: "followers" } })}
        onFollowing={() => router.push({ pathname: "/(employer)/follows-list", params: { id: userId ?? "", kind: "following" } })}
      />
      {companyLeft ? (
        <Button
          label={`Complete your company · ${companyLeft} left`}
          icon="company"
          onPress={() => router.push("/(employer)/company-setup")}
        />
      ) : null}
      <Button label="My Posts" icon="news" variant="secondary" onPress={() => router.push("/(employer)/my-posts")} />
      <AiMatchCard audience="employer" />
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
            c.size && `Size: ${c.size}`,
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
            fontSize: 12.5,
          }}
        >
          {c.email_domain_verified
            ? "✓ Business email domain verified"
            : "Not verified yet — verification coming later."}
        </Text>
      </SectionCard>
      <SectionCard label="Subscription" icon="billing" action="Open" onAction={() => router.push("/(employer)/billing")}>
        <Text style={{ color: t.color.ink }}>View your organization plan and available features.</Text>
      </SectionCard>
      <SectionCard label="Legal" icon="doc">
        <View style={{ gap: 8 }}>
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

      <SectionCard label="Account" icon="settings">
        <View style={{ gap: 10 }}>
          <LanguageSwitcher />
          <ThemeSwitcher />
          <Button label="Sign out" icon="signout" variant="secondary" onPress={signOut} />
          <Button label="Delete account" icon="trash" variant="destructive" onPress={confirmDelete} />
        </View>
      </SectionCard>
    </ScrollView>
    </SafeAreaView>
  );
}
