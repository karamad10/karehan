import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Button, EmptyState, ErrorState, Icon, PageTitle, SkeletonList, Text, SectionCard, StatusPill } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useTheme } from "../../src/theme/useTheme";
import { useMyApplications } from "../../src/applications/useMyApplications";
import { useI18n } from "../../src/i18n/useI18n";
import { useStartMessageThread } from "../../src/messages/useMessages";
export default function Applications() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, isError, isRefetching, refetch, withdraw } = useMyApplications();
  const { start } = useStartMessageThread();
  const openMessages = async (applicationId: string) => {
    try {
      const threadId = await start(applicationId);
      router.push({ pathname: "/(seeker)/message-thread", params: { threadId } });
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't open messages"), e?.message ?? i18n.t("Please try again."));
    }
  };
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }} refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}>
        <PageTitle title="Applications" right={<NotificationBellButton to="/(seeker)/notifications" />} />
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && (data ?? []).length === 0 ? <EmptyState icon="doc" title="No applications yet" body="Jobs you apply to will show up here with their status." /> : null}
        {(data ?? []).map((a: any) => (
          <SectionCard key={a.id} label={a.company ?? "Application"} icon="company">
            <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: a.job_id } })}>{a.title}</Text>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
              <StatusPill status={a.status} />
              <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
                <Icon name="calendar" size={12} />
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{new Date(a.created_at).toLocaleDateString()}</Text>
              </View>
            </View>
            <View
              style={{
                borderTopColor: t.color.line,
                borderTopWidth: 1,
                marginTop: 12,
                paddingTop: 12,
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: t.spacing.sm,
              }}
            >
              <Button label="Message employer" icon="message" variant="secondary" size="sm" onPress={() => openMessages(a.id)} />
              {a.status === "submitted" ? (
                <Text onPress={() => withdraw(a.id)} style={{ color: t.color.danger, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Withdraw</Text>
              ) : null}
            </View>
          </SectionCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
