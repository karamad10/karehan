import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { NotificationBell } from "../ui/NotificationBell";
import { useNotifications } from "./useNotifications";

export function NotificationBellButton({ to }: { to: string }) {
  const router = useRouter();
  const { unreadCount } = useNotifications();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(to as never)} style={{ paddingHorizontal: 12 }}>
      <NotificationBell unread={unreadCount} />
    </Pressable>
  );
}
