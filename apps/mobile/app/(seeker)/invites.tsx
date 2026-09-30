import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { Button, EmptyState, ErrorState, Icon, SkeletonList, Text, ListRow } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDate } from "../../src/lib/formatDate";
import { useMyInvites } from "../../src/invites/useMyInvites";
import { errorText } from "../../src/lib/userError";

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
      Alert.alert(i18n.t("Something went wrong"), errorText(e, i18n.t));
    }
  };
  const decline = async (id: string) => {
    try {
      await respond(id, "declined");
    } catch (e: any) {
      Alert.alert(i18n.t("Something went wrong"), errorText(e, i18n.t));
    }
  };

  const statusLabel: Record<string, string> = {
    sent: i18n.t("Invitation"),
    accepted: i18n.t("Accepted"),
    declined: i18n.t("Declined"),
  };

  return (
    <TabScreen title="Invitations" eyebrow="Invites" notifTo="/(seeker)/notifications" messagesTo="/(seeker)/messages" gap="sm" refreshing={isRefetching} onRefresh={refetch}>
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && (data ?? []).length === 0 ? (
          <EmptyState icon="send" title="No invitations yet" body="When an employer invites you to apply, it'll show up here." />
        ) : null}
        {(data ?? []).map((inv) => (
          <ListRow
            key={inv.id}
            avatarUri={inv.logoUrl}
            monogram={inv.company?.[0] ?? "C"}
            title={inv.jobTitle ?? i18n.t("A role")}
            subtitle={inv.company ?? ""}
            onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: inv.jobId } })}
            trailing={inv.status !== "sent" ? (
              <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{statusLabel[inv.status]}</Text>
            ) : undefined}
          >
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
                <Icon name="calendar" size={t.icon.xs} />
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{formatDate(inv.createdAt, i18n.language)}</Text>
              </View>
            )}
          </ListRow>
        ))}
    </TabScreen>
  );
}
