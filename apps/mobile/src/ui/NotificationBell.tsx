import { View } from "react-native";
import { Text } from "./Text";

export function NotificationBell({ unread = 0 }: { unread?: number }) {
  return (
    <View accessibilityRole="button" accessibilityLabel={`Notifications, ${unread} unread`}>
      <Text style={{ fontSize: 18 }}>🔔{unread > 0 ? ` ${unread}` : ""}</Text>
    </View>
  );
}
