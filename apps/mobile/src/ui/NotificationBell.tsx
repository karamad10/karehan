import { View } from "react-native";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

export function NotificationBell({ unread = 0 }: { unread?: number }) {
  const { t } = useI18n();
  return (
    <View accessibilityRole="button" accessibilityLabel={t("Notifications, {count} unread", { count: unread })}>
      <Text style={{ fontSize: 18 }}>🔔{unread > 0 ? ` ${unread}` : ""}</Text>
    </View>
  );
}
