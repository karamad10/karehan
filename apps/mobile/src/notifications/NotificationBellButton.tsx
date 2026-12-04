import { useRouter } from "expo-router";
import { NotificationBell } from "../ui/NotificationBell";
import { useNotifications } from "./useNotifications";

export function NotificationBellButton({ to, caption }: { to: string; caption?: boolean }) {
  const router = useRouter();
  const { unreadCount } = useNotifications();
  return <NotificationBell unread={unreadCount} caption={caption} onPress={() => router.push(to as never)} />;
}
