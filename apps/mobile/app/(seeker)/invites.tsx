import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Avatar, Button, EmptyState, ErrorState, Icon, PageTitle, SkeletonList, Text } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useMyInvites } from "../../src/invites/useMyInvites";

export default function Invites() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, isError, isRefetching, refetch, respond } = useMyInvites();

  const accept = async (id: string, jobId: string) => {
    try {
      await respond(id, "accepted");
      router.push({ pathname: "/(seeker)/job-detail", params: { id: jobId } });
    } catch (e: any) {
      Alert.alert(i18n.t("Something went wrong"), e?.message ?? i18n.t("Please try again."));
    }
  };
  const decline = async (id: string) => {
    try {
      await respond(id, "declined");
    } catch (e: any) {
      Alert.alert(i18n.t("Something went wrong"), e?.message ?? i18n.t("Please try again."));
    }
  };

  const statusLabel: Record<string, string> = {
    sent: i18n.t("Invitation"),
    accepted: i18n.t("Accepted"),
    declined: i18n.t("Declined"),
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }} refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}>
        <PageTitle title="Invitations" eyebrow="Invites" right={<NotificationBellButton to="/(seeker)/notifications" />} />
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && (data ?? []).length === 0 ? (
          <EmptyState icon="send" title="No invitations yet" body="When an employer invites you to apply, it'll show up here." />
        ) : null}
        {(data ?? []).map((inv) => (
          <View key={inv.id} style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 10 }}>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
              <Avatar uri={inv.logoUrl} monogram={(inv.company?.[0] ?? "C").toUpperCase()} size={44} />
              <View style={{ flex: 1 }}>
                <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: inv.jobId } })}>
                  {inv.jobTitle ?? i18n.t("A role")}
                </Text>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{inv.company ?? ""}</Text>
              </View>
              {inv.status !== "sent" ? (
                <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{statusLabel[inv.status]}</Text>
              ) : null}
            </View>
            {inv.message ? <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta }}>{inv.message}</Text> : null}
            {inv.status === "sent" ? (
              <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Button label="View & apply" icon="send" size="sm" onPress={() => accept(inv.id, inv.jobId)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button label="Decline" variant="secondary" size="sm" onPress={() => decline(inv.id)} />
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
                <Icon name="calendar" size={12} />
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{new Date(inv.createdAt).toLocaleDateString()}</Text>
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
