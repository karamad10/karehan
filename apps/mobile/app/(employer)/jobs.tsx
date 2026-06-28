import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Screen, PageTitle, Text, Button, EmptyState, ErrorState, Icon, SectionCard, SkeletonList } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useI18n } from "../../src/i18n/useI18n";
import { isExpired } from "@talentsouq/shared";

export default function MyJobs() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, isError, isRefetching, refetch, setStatus } = useEmployerJobs();
  const changeStatus = (id: string, status: "active" | "paused" | "closed") => {
    setStatus(id, status).catch(() => Alert.alert(i18n.t("Couldn't update the job"), i18n.t("Please try again.")));
  };
  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  if (isError) return <Screen><ErrorState onRetry={refetch} /></Screen>;
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }} refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}>
        <PageTitle title="My jobs" eyebrow="Listings" right={<NotificationBellButton to="/(employer)/notifications" />} />
        <Button label="Post a job" icon="add" onPress={() => router.push("/(employer)/post-job")} />
        <Button label="Find candidates" icon="people" variant="secondary" onPress={() => router.push("/(employer)/find-candidates")} />
        {(data ?? []).length === 0 ? <EmptyState icon="briefcase" title="No listings yet" body="Post your first job to start receiving applications." /> : null}
        {(data ?? []).map((j: any) => {
          const label = isExpired(j.application_deadline) ? "Expired" : j.status;
          return (
            <SectionCard key={j.id} label={label} icon="briefcase" action="Edit" onAction={() => router.push({ pathname: "/(employer)/post-job", params: { id: j.id } })}>
              <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }}>{j.title}</Text>
              <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{j.employment_type?.replace("_", " ")} · {j.location_mode} · closes {j.application_deadline}</Text>
              <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 14, marginTop: 8 }}>
                {j.status !== "closed" ? (
                  <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
                    <Icon name={j.status === "paused" ? "play" : "pause"} size={13} color={t.color.primary} />
                    <Text onPress={() => changeStatus(j.id, j.status === "paused" ? "active" : "paused")} style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>{j.status === "paused" ? "Resume" : "Pause"}</Text>
                  </View>
                ) : null}
                {j.status !== "closed" ? (
                  <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
                    <Icon name="close" size={13} color={t.color.danger} />
                    <Text onPress={() => changeStatus(j.id, "closed")} style={{ color: t.color.danger, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Close</Text>
                  </View>
                ) : null}
              </View>
            </SectionCard>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
