import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Screen, PageTitle, Text, Button, EmptyState, ErrorState, Icon, SectionCard, SkeletonList } from "../../src/ui";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { useVacancySummary, EXPIRING_WINDOW_DAYS } from "../../src/employer/useVacancySummary";
import { useI18n } from "../../src/i18n/useI18n";
import { isExpired } from "@talentsouq/shared";

export default function MyJobs() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, summary, isLoading, isError, isRefetching, refetch, setStatus, duplicateJob } = useVacancySummary();
  const changeStatus = (id: string, status: "draft" | "active" | "paused" | "closed") => {
    setStatus(id, status).catch(() => Alert.alert(i18n.t("Couldn't update the job"), i18n.t("Please try again.")));
  };
  const duplicate = (id: string) => {
    duplicateJob(id)
      .then(() => Alert.alert(i18n.t("Duplicated"), i18n.t("The copy was saved as a draft.")))
      .catch(() => Alert.alert(i18n.t("Couldn't duplicate the job"), i18n.t("Please try again.")));
  };

  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  if (isError) return <Screen><ErrorState onRetry={refetch} /></Screen>;

  // Vacancy Management metric row (spec Section 2). "Expiring" uses the accent
  // colour per the spec's implementation note.
  const metrics: { label: string; value: number; tone: "ink" | "accent" }[] = [
    { label: "Active jobs", value: summary.active, tone: "ink" },
    { label: "Draft jobs", value: summary.draft, tone: "ink" },
    { label: "Expiring jobs", value: summary.expiring, tone: "accent" },
    { label: "Closed jobs", value: summary.closed, tone: "ink" },
  ];

  const actionRow = (children: React.ReactNode) => (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 14, marginTop: 8 }}>
      {children}
    </View>
  );
  const action = (icon: Parameters<typeof Icon>[0]["name"], label: string, color: string, onPress: () => void) => (
    <View key={label} style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
      <Icon name={icon} size={13} color={color} />
      <Text onPress={onPress} style={{ color, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>{label}</Text>
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }} refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}>
        <PageTitle title="My jobs" eyebrow="Listings" right={<HeaderActions messagesTo="/(employer)/messages" notifTo="/(employer)/notifications" />} />

        <SectionCard label="Vacancy management" icon="chart">
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
            {metrics.map((m) => (
              <View key={m.label} style={{ flexGrow: 1, flexBasis: "22%", minWidth: 0 }}>
                <Text raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, fontFamily: t.font.family.display, color: t.color[m.tone] }}>
                  {m.value}
                </Text>
                <Text raw numberOfLines={2} style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
                  {i18n.t(m.label)}
                </Text>
              </View>
            ))}
          </View>
          {summary.expiring > 0 ? (
            <Text style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginTop: t.spacing.sm }}>
              {`${summary.expiring} closing within ${EXPIRING_WINDOW_DAYS} days.`}
            </Text>
          ) : null}
        </SectionCard>

        <Button label="Post a job" icon="add" onPress={() => router.push("/(employer)/post-job")} />
        <Button label="Find candidates" icon="people" variant="secondary" onPress={() => router.push("/(employer)/find-candidates")} />
        {(data ?? []).length === 0 ? <EmptyState icon="briefcase" title="No listings yet" body="Post your first job to start receiving applications." /> : null}
        {(data ?? []).map((j: any) => {
          const label = j.status === "draft" ? "Draft" : isExpired(j.application_deadline) ? "Expired" : j.status;
          return (
            <SectionCard key={j.id} label={label} icon="briefcase" action="Edit" onAction={() => router.push({ pathname: "/(employer)/post-job", params: { id: j.id } })}>
              <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }}>{j.title}</Text>
              <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{j.employment_type?.replace("_", " ")} · {j.location_mode} · closes {j.application_deadline}</Text>
              {actionRow(
                <>
                  {j.status === "draft"
                    ? action("play", i18n.t("Publish"), t.color.primary, () => changeStatus(j.id, "active"))
                    : null}
                  {j.status !== "closed" && j.status !== "draft"
                    ? action(j.status === "paused" ? "play" : "pause", j.status === "paused" ? i18n.t("Resume") : i18n.t("Pause"), t.color.primary, () => changeStatus(j.id, j.status === "paused" ? "active" : "paused"))
                    : null}
                  {action("people", i18n.t("Applicants"), t.color.primary, () => router.push({ pathname: "/(employer)/job-applicants", params: { jobId: j.id } }))}
                  {action("copy", i18n.t("Duplicate"), t.color.primary, () => duplicate(j.id))}
                  {j.status !== "closed"
                    ? action("close", i18n.t("Close"), t.color.danger, () => changeStatus(j.id, "closed"))
                    : null}
                </>,
              )}
            </SectionCard>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
