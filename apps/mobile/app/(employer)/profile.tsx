import { ScrollView, View, Alert, Linking, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Screen, Text, Display, PageTitle, SectionCard, SkeletonList, Avatar, Button } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "../../src/theme/ThemeSwitcher";
import { useI18n } from "../../src/i18n/useI18n";

export default function EmployerProfile() {
  const t = useTheme();
  const router = useRouter();
  const { signOut, deleteAccount } = useAuth();
  const { t: translate, isRTL } = useI18n();
  const { data, isLoading } = useEmployerProfile();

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
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <PageTitle title="Profile" eyebrow="Account" right={<NotificationBellButton to="/(employer)/notifications" />} />
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 14 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translate("Change logo")}
          onPress={() => router.push("/(employer)/c-details")}
        >
          <Avatar uri={c.logo_url} monogram={(c.company_name?.[0] ?? "C").toUpperCase()} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Display raw style={{ fontSize: 20 }}>{c.company_name ?? translate("Your company")}</Display>
          <Text raw style={{ color: t.color.muted, fontSize: 12 }}>
            {[c.industry, c.size, c.hq_location].filter(Boolean).join(" · ")}
          </Text>
        </View>
      </View>
      {!c.description ? (
        <View
          style={{
            backgroundColor: t.color.accentTint,
            borderColor: t.color.accent,
            borderWidth: 1,
            borderRadius: t.radius.lg,
            padding: t.spacing.md,
          }}
        >
          <Text style={{ color: t.color.accent, fontSize: 12 }}>
            Add a description &amp; contact to start posting jobs.
          </Text>
        </View>
      ) : null}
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
        <Text style={{ color: t.color.ink }}>Manage your plan, featured listings, and invoices.</Text>
      </SectionCard>
      <SectionCard label="Legal" icon="doc">
        <View style={{ gap: 8 }}>
          <Text
            style={{ color: t.color.primary, fontSize: t.font.size.body }}
            onPress={() => Linking.openURL("https://talentsouq.com/privacy")}
          >
            {translate("Privacy Policy")}
          </Text>
          <Text
            style={{ color: t.color.primary, fontSize: t.font.size.body }}
            onPress={() => Linking.openURL("https://talentsouq.com/terms")}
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
