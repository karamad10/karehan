import { ScrollView, View, Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Display, EmptyState, Text, SectionCard, Avatar, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useJobApplicants } from "../../src/applications/useJobApplicants";

export default function JobApplicants() {
  const t = useTheme(); const router = useRouter();
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const { data, isLoading } = useJobApplicants(jobId);
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display raw style={{ fontSize: t.font.size.lg }}>{title ?? "Applicants"}</Display>
      {isLoading ? <Text>Loading…</Text> : null}
      {!isLoading && (data ?? []).length === 0 ? <EmptyState icon="people" title="No applicants yet" body="When someone applies to this job, they will show up here." /> : null}
      {(data ?? []).map((a: any) => (
        <Pressable key={a.id} onPress={() => router.push({ pathname: "/(employer)/applicant", params: { applicationId: a.id } })}>
          <SectionCard label="Applicant" icon="person">
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <Avatar uri={a.avatar_url} monogram={(a.name?.[0] ?? "•").toUpperCase()} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text raw style={{ fontSize: t.font.size.body, fontWeight: "700" }}>{a.name ?? "Applicant"}</Text>
                <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{a.headline ?? ""}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 11 }}>
              <StatusPill status={a.status} />
              <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{new Date(a.created_at).toLocaleDateString()}</Text>
            </View>
          </SectionCard>
        </Pressable>
      ))}
    </ScrollView>
  );
}
