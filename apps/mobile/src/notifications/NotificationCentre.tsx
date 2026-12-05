import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { notificationRoute } from "@talentsouq/shared";
import { SafeAreaView } from "react-native-safe-area-context";
import { HeaderActions } from "../ui/HeaderActions";
import { Button, EmptyState, ErrorState, IconButton, PageTitle, SkeletonList, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useNotifications } from "./useNotifications";
import { useI18n } from "../i18n/useI18n";
import { DATE_TIME, formatDate } from "../lib/formatDate";
import { notificationBody, notificationTitle } from "./body";

export function NotificationCentre({ settingsHref }: { settingsHref: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { data, isLoading, isError, isRefetching, refetch, markRead, markAllRead } = useNotifications();

  const open = async (n: any) => {
    if (!n.read) await markRead(n.id);
    // A team invitation is redeemed from its token, not by visiting a screen:
    // `usePendingInvite` watches the opening URL, so re-opening the app at the
    // invite link is what actually joins the organization.
    if (n.type === "org_invite" && n.data?.token) {
      await Linking.openURL(Linking.createURL(`/invite?token=${n.data.token}`)).catch(() => {});
      return;
    }
    const r = notificationRoute(n);
    if (r) router.push(r as never);
  };

  // Same header as the tabs (see PageTitle `back`): the role's base from the settings route.
  const base = settingsHref.startsWith("/(employer)") ? "/(employer)" : "/(seeker)";

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.sm }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching ?? false} onRefresh={refetch} />}
    >
      <PageTitle
        title="Notifications"
        back
        right={<HeaderActions messagesTo={`${base}/messages`} notifTo={`${base}/notifications`} active="notifications" />}
      />
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
        <IconButton icon="settings" label="Notification settings" onPress={() => router.push(settingsHref as never)} />
        <Button label="Mark all read" variant="ghost" size="sm" onPress={markAllRead} />
      </View>
      {isLoading ? <SkeletonList count={4} /> : null}
      {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
      {!isLoading && !isError && (data ?? []).length === 0 ? (
        <EmptyState icon="bell" title="No notifications yet" body="Updates about your applications and messages will land here." />
      ) : null}
      {(data ?? []).map((n: any) => (
        <Pressable
          key={n.id}
          onPress={() => open(n)}
          style={{
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            gap: t.spacing.ms,
            padding: t.spacing.ms,
            borderRadius: t.radius.md,
            minHeight: 52,
            backgroundColor: n.read ? "transparent" : t.color.primaryTint,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: t.radius.pill,
              marginTop: t.spacing.sm,
              backgroundColor: n.read ? "transparent" : t.color.primary,
            }}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text raw style={{ fontSize: t.font.size.body, lineHeight: t.font.line.body, fontFamily: t.font.family.uiBold, color: t.color.ink }}>{notificationTitle(n, i18n.t)}</Text>
            <Text raw style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: n.read ? t.color.muted : t.color.onPrimaryTint }}>{notificationBody(n, i18n.language)}</Text>
            <Text raw style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: n.read ? t.color.subtle : t.color.onPrimaryTint, marginTop: t.spacing.xs }}>
              {formatDate(n.created_at, i18n.language, DATE_TIME)}
            </Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
    </SafeAreaView>
  );
}
