import { View } from "react-native";
import { SymbolView } from "expo-symbols";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

export function NotificationBell({ unread = 0 }: { unread?: number }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  return (
    <View
      accessibilityRole="button"
      accessibilityLabel={tr("Notifications, {count} unread", { count: unread })}
      style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}
    >
      <SymbolView
        name={{ ios: "bell", android: "notifications", web: "notifications" }}
        tintColor={t.color.ink}
        size={22}
        style={{ width: 22, height: 22 }}
      />
      {unread > 0 ? (
        <View
          style={{
            position: "absolute",
            top: -2,
            right: -4,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: t.color.primary,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 3,
          }}
        >
          <Text raw style={{ color: t.color.onPrimary, fontSize: 10, fontFamily: t.font.family.uiBold }}>
            {unread > 9 ? "9+" : unread}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
