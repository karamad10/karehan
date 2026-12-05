import { useRouter } from "expo-router";
import { NotificationBell } from "../ui/NotificationBell";
import { useNotifications } from "./useNotifications";

export function NotificationBellButton({ to, caption, active }: { to: string; caption?: boolean; active?: boolean }) {
  const router = useRouter();
  const { unreadCount } = useNotifications();
  return <NotificationBell unread={unreadCount} caption={caption} active={active} onPress={() => router.push(to as never)} />;
}
