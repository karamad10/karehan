import { ScrollView, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { notificationRoute } from "@karehan/shared";
import { Display, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useNotifications } from "./useNotifications";
import { useI18n } from "../i18n/useI18n";

export function NotificationCentre({ settingsHref }: { settingsHref: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { data, isLoading, markRead, markAllRead } = useNotifications();

  const open = async (n: any) => {
    if (!n.read) await markRead(n.id);
    const r = notificationRoute(n);
    if (r) router.push(r as never);
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: 6 }}
    >
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Display style={{ fontSize: t.font.size.display }}>Notifications</Display>
        <Text
          onPress={markAllRead}
          style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
        >
          Mark all read
        </Text>
      </View>
      <Text
        onPress={() => router.push(settingsHref as never)}
        style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: 6 }}
      >
        ⚙ Settings
      </Text>
      {isLoading ? <Text>Loading…</Text> : null}
      {!isLoading && (data ?? []).length === 0 ? (
        <Text style={{ color: t.color.muted }}>No notifications yet.</Text>
      ) : null}
      {(data ?? []).map((n: any) => (
        <Pressable
          key={n.id}
          onPress={() => open(n)}
          style={{
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            gap: 11,
            padding: 12,
            borderRadius: 14,
            backgroundColor: n.read ? "transparent" : t.color.primaryTint,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              marginTop: 6,
              backgroundColor: n.read ? "transparent" : t.color.primary,
            }}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text raw style={{ fontSize: t.font.size.body, fontWeight: "700" }}>{n.title}</Text>
            <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, marginTop: 1 }}>{n.body}</Text>
            <Text style={{ fontSize: t.font.size.micro, color: t.color.muted, marginTop: 3 }}>
              {new Date(n.created_at).toLocaleString()}
            </Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
