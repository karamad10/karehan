import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Display, Text, SectionCard, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useMyApplications } from "../../src/applications/useMyApplications";
export default function Applications() {
  const t = useTheme(); const router = useRouter();
  const { data, isLoading, withdraw } = useMyApplications();
  if (isLoading) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: t.font.size.display }}>Applications</Display>
      {(data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>{"You haven't applied to any jobs yet."}</Text> : null}
      {(data ?? []).map((a: any) => (
        <SectionCard key={a.id} label={a.company ?? "Application"}>
          <Text style={{ fontSize: t.font.size.title, fontWeight: "700" }} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: a.job_id } })}>{a.title}</Text>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <StatusPill status={a.status} />
            <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
              <Text
                accessibilityRole="button"
                accessibilityLabel={`Message ${a.company ?? "Employer"}`}
                onPress={() => router.push({ pathname: "/(seeker)/conversation", params: { applicationId: a.id, peerName: a.company ?? "Employer" } })}
                style={{ color: t.color.emerald, fontSize: t.font.size.micro }}
              >
                Message
              </Text>
              {a.status === "submitted" ? (
                <Text onPress={() => withdraw(a.id)} style={{ color: t.color.danger, fontSize: t.font.size.micro }}>Withdraw</Text>
              ) : (
                <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{new Date(a.created_at).toLocaleDateString()}</Text>
              )}
            </View>
          </View>
        </SectionCard>
      ))}
    </ScrollView>
  );
}
