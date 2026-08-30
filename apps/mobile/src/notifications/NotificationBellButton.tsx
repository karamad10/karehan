import { useRouter } from "expo-router";
import { NotificationBell } from "../ui/NotificationBell";
import { useNotifications } from "./useNotifications";

export function NotificationBellButton({ to }: { to: string }) {
  const router = useRouter();
  const { unreadCount } = useNotifications();
  return <NotificationBell unread={unreadCount} onPress={() => router.push(to as never)} />;
}
