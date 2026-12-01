import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { EmptyState, ErrorState, Icon, SegmentedControl, SkeletonList, Text } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useI18n } from "../../src/i18n/useI18n";
import { useOrganization } from "../../src/employer/useOrganization";

export default function Applicants() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { organizationId } = useOrganization(); const uid = organizationId ?? undefined;
  const [tab, setTab] = useState<"active" | "all">("active");
  const { data, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ["jobs-with-counts", uid], enabled: !!uid,
    queryFn: async () => {
      const { data: jobs } = await supabase.from("jobs").select("id, title, status, applications(count)").eq("employer_id", uid!).order("created_at", { ascending: false });
      return (jobs ?? []).map((j: any) => ({ id: j.id, title: j.title, status: j.status, count: j.applications?.[0]?.count ?? 0 }));
    },
  });
  const visible = useMemo(() => (data ?? []).filter((j: any) => tab === "all" || j.status === "active"), [data, tab]);
  const total = (data ?? []).reduce((sum: number, job: any) => sum + job.count, 0);
  return (
    <TabScreen title="Applicants" eyebrow="Candidates" notifTo="/(employer)/notifications" messagesTo="/(employer)/messages" gap="sm" refreshing={isRefetching} onRefresh={refetch}>
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError ? <View style={{ backgroundColor: t.color.primaryTint, borderRadius: t.radius.lg, padding: t.spacing.md }}><Text raw style={{ fontSize: t.font.size.display, lineHeight: t.font.line.display, fontFamily: t.font.family.display, color: t.color.onPrimaryTint }}>{total}</Text><Text raw style={{ color: t.color.onPrimaryTint }}>{i18n.t("Applicants across all jobs")}</Text></View> : null}
        <SegmentedControl options={[{ value: "active", label: "Active jobs" }, { value: "all", label: "All jobs" }]} value={tab} onChange={setTab} />
        {!isLoading && !isError && visible.length === 0 ? <EmptyState icon="people" title="No applicants yet" body="Applicants for your job posts will appear here." /> : null}
        <View style={{ backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line, borderRadius: t.radius.lg, overflow: "hidden" }}>
          {visible.map((j: any, index: number) => (
            <Pressable key={j.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/(employer)/job-applicants", params: { jobId: j.id, title: j.title } })} style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12, padding: t.spacing.md, borderTopWidth: index ? 1 : 0, borderTopColor: t.color.line }}>
              <View style={{ flex: 1 }}><Text raw numberOfLines={1} style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold }}>{j.title}</Text><Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{i18n.t(j.count === 1 ? "{count} applicant" : "{count} applicants", { count: j.count })}</Text></View>
              <Icon name="next" size={t.icon.sm} color={t.color.muted} />
            </Pressable>
          ))}
        </View>
    </TabScreen>
  );
}
