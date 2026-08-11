import { useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Button, EmptyState, ErrorState, Icon, PageTitle, SkeletonList, Text, SectionCard, StatusPill } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { ApplyStatusFeedback } from "../../src/applications/ApplyStatusFeedback";
import { useTheme } from "../../src/theme/useTheme";
import { useMyApplications } from "../../src/applications/useMyApplications";
import { useWithdrawApplication } from "../../src/applications/useWithdrawApplication";
import { useI18n } from "../../src/i18n/useI18n";
import { useStartMessageThread } from "../../src/messages/useMessages";

export default function Applications() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, isError, isRefetching, refetch } = useMyApplications();
  const { confirmWithdraw, pendingId } = useWithdrawApplication();
  const { start } = useStartMessageThread();
  const [tab, setTab] = useState<"easy" | "external">("easy");

  const all = data ?? [];
  const easyCount = all.filter((a: any) => !a.isExternal).length;
  const externalCount = all.filter((a: any) => a.isExternal).length;
  const shown = all.filter((a: any) => (tab === "external" ? a.isExternal : !a.isExternal));

  const openMessages = async (applicationId: string) => {
    try {
      const threadId = await start(applicationId);
      router.push({ pathname: "/(seeker)/message-thread", params: { threadId } });
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't open messages"), e?.message ?? i18n.t("Please try again."));
    }
  };

  const tabButton = (value: "easy" | "external", label: string) => {
    const active = tab === value;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setTab(value)}
        style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: t.radius.md, backgroundColor: active ? t.color.primary : "transparent" }}
      >
        <Text style={{ color: active ? t.color.onPrimary : t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }} refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}>
        <PageTitle title="Applications" eyebrow="Tracking" right={<NotificationBellButton to="/(seeker)/notifications" />} />
        <View style={{ flexDirection: "row", backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: 4, gap: 4 }}>
          {tabButton("easy", `${i18n.t("Easy Applies")}${easyCount ? ` (${easyCount})` : ""}`)}
          {tabButton("external", `${i18n.t("External Applies")}${externalCount ? ` (${externalCount})` : ""}`)}
        </View>
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && shown.length === 0 ? (
          <EmptyState
            icon="doc"
            title={tab === "external" ? "No external applications" : "No applications yet"}
            body={tab === "external" ? "Jobs you apply to on a company's own site will show up here." : "Jobs you apply to will show up here with their status."}
          />
        ) : null}
        {shown.map((a: any) => (
          <SectionCard key={a.id} label={a.company ?? "Application"} icon="company">
            <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: a.job_id } })}>{a.title}</Text>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
              {a.isExternal ? (
                <View style={{ backgroundColor: t.color.accentTint, borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9 }}>
                  <Text style={{ color: t.color.accent, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{i18n.t("Applied externally")}</Text>
                </View>
              ) : (
                <StatusPill status={a.status} />
              )}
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
              {a.isExternal ? (
                <Button label="Open posting" icon="globe" variant="secondary" size="sm" onPress={() => a.applyUrl && Linking.openURL(a.applyUrl).catch(() => {})} />
              ) : (
                <Button label="Message employer" icon="message" variant="secondary" size="sm" onPress={() => openMessages(a.id)} />
              )}
              {a.status === "submitted" ? (
                <Text
                  onPress={pendingId ? undefined : () => confirmWithdraw(a.id)}
                  style={{ color: pendingId === a.id ? t.color.muted : t.color.danger, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
                >
                  {i18n.t(pendingId === a.id ? "Withdrawing…" : "Withdraw")}
                </Text>
              ) : null}
            </View>
          </SectionCard>
        ))}
        {!isLoading && !isError && all.length > 0 ? <ApplyStatusFeedback topic="apply_status" /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
