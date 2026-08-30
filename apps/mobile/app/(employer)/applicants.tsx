import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { EmptyState, ErrorState, SkeletonList, Text, SectionCard } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useAuth } from "../../src/auth/useAuth";
import { useI18n } from "../../src/i18n/useI18n";

export default function Applicants() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const { data, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ["jobs-with-counts", uid], enabled: !!uid,
    queryFn: async () => {
      const { data: jobs } = await supabase.from("jobs").select("id, title, applications(count)").eq("employer_id", uid!).order("created_at", { ascending: false });
      return (jobs ?? []).map((j: any) => ({ id: j.id, title: j.title, count: j.applications?.[0]?.count ?? 0 }));
    },
  });
  return (
    <TabScreen title="Applicants" eyebrow="Candidates" notifTo="/(employer)/notifications" messagesTo="/(employer)/messages" gap="sm" refreshing={isRefetching} onRefresh={refetch}>
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && (data ?? []).length === 0 ? <EmptyState icon="people" title="No applicants yet" body="Applicants for your job posts will appear here." /> : null}
        {(data ?? []).map((j: any) => (
          <SectionCard key={j.id} label={i18n.t(j.count === 1 ? "{count} applicant" : "{count} applicants", { count: j.count })} icon="people" action="View" onAction={() => router.push({ pathname: "/(employer)/job-applicants", params: { jobId: j.id, title: j.title } })}>
            <Text raw style={{ fontSize: t.font.size.title, fontWeight: "700" }}>{j.title}</Text>
          </SectionCard>
        ))}
    </TabScreen>
  );
}
