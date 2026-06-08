import { useQuery } from "@tanstack/react-query";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Display, Text, SectionCard } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useAuth } from "../../src/auth/useAuth";
import { useI18n } from "../../src/i18n/useI18n";

export default function Applicants() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const { data, isLoading } = useQuery({
    queryKey: ["jobs-with-counts", uid], enabled: !!uid,
    queryFn: async () => {
      const { data: jobs } = await supabase.from("jobs").select("id, title, applications(count)").eq("employer_id", uid!).order("created_at", { ascending: false });
      return (jobs ?? []).map((j: any) => ({ id: j.id, title: j.title, count: j.applications?.[0]?.count ?? 0 }));
    },
  });
  if (isLoading) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: t.font.size.display }}>Applicants</Display>
      {(data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>No jobs yet.</Text> : null}
      {(data ?? []).map((j: any) => (
        <SectionCard key={j.id} label={i18n.t(j.count === 1 ? "{count} applicant" : "{count} applicants", { count: j.count })} action="View" onAction={() => router.push({ pathname: "/(employer)/job-applicants", params: { jobId: j.id, title: j.title } })}>
          <Text raw style={{ fontSize: t.font.size.title, fontWeight: "700" }}>{j.title}</Text>
        </SectionCard>
      ))}
    </ScrollView>
  );
}
