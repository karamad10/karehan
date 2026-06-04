import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Display, SectionCard, Avatar } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";

export default function EmployerProfile() {
  const t = useTheme();
  const router = useRouter();
  const { data, isLoading } = useEmployerProfile();
  if (isLoading) return <Screen><Text>Loading…</Text></Screen>;
  const c: any = data ?? {};
  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar uri={c.logo_url} monogram={(c.company_name?.[0] ?? "C").toUpperCase()} />
        <View style={{ flex: 1 }}>
          <Display style={{ fontSize: 20 }}>{c.company_name ?? "Your company"}</Display>
          <Text style={{ color: t.color.muted, fontSize: 12 }}>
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
        <Text style={{ color: "#4A4339" }}>{c.description ?? "Describe your company."}</Text>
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
    </ScrollView>
  );
}
