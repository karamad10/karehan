import { ScrollView, View, Alert } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Display, SectionCard, Avatar, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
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

  if (isLoading) return <Screen><Text>Loading…</Text></Screen>;
  const c: any = data ?? {};
  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 14 }}>
        <Avatar uri={c.logo_url} monogram={(c.company_name?.[0] ?? "C").toUpperCase()} />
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
            backgroundColor: "#FFFBEB",
            borderColor: "#FDE68A",
            borderWidth: 1,
            borderRadius: t.radius.lg,
            padding: t.spacing.md,
          }}
        >
          <Text style={{ color: "#92610A", fontSize: 12 }}>
            Add a description &amp; contact to start posting jobs.
          </Text>
        </View>
      ) : null}
      <SectionCard label="About" action="Edit" onAction={() => router.push("/(employer)/c-about")}>
        <Text raw style={{ color: "#4A4339" }}>{c.description ?? translate("Describe your company.")}</Text>
      </SectionCard>
      <SectionCard
        label="Company details"
        action="Edit"
        onAction={() => router.push("/(employer)/c-details")}
      >
        <Text style={{ color: "#4A4339" }}>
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
      <SectionCard label="Contact" action="Edit" onAction={() => router.push("/(employer)/c-contact")}>
        <Text style={{ color: "#4A4339" }}>
          {[c.contact_name, c.contact_email, c.contact_phone].filter(Boolean).join("\n") ||
            "Add a contact."}
        </Text>
      </SectionCard>
      <SectionCard label="Verification">
        <Text
          style={{
            color: c.email_domain_verified ? t.color.emeraldDeep : t.color.muted,
            fontSize: 12.5,
          }}
        >
          {c.email_domain_verified
            ? "✓ Business email domain verified"
            : "Not verified yet — verification coming later."}
        </Text>
      </SectionCard>
      <SectionCard label="Subscription" action="Open" onAction={() => router.push("/(employer)/billing")}>
        <Text style={{ color: "#4A4339" }}>Manage your plan, featured listings, and invoices.</Text>
      </SectionCard>
      <SectionCard label="Account">
        <View style={{ gap: 10 }}>
          <LanguageSwitcher />
          <Button label="Sign out" accent="employer" onPress={signOut} />
          <Button label="Delete account" accent="danger" onPress={confirmDelete} />
        </View>
      </SectionCard>
    </ScrollView>
  );
}
