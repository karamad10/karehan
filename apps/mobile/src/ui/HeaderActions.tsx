import { View } from "react-native";
import { useI18n } from "../i18n/useI18n";
import { NotificationBellButton } from "../notifications/NotificationBellButton";
import { MessagesButton } from "../messages/MessagesButton";
import { FeedButton } from "../posts/FeedButton";

/**
 * The standard header actions: messages, optionally feed, then notifications.
 *
 * Order is fixed so the bell stays in the corner it has always occupied.
 * `feedTo` is only passed from Home, where the feed used to live inline —
 * every other screen keeps just the messages/notifications pair. Deep-import
 * this — like TabScreen it pulls in supabase via its hooks, so it is
 * deliberately not in the ui barrel.
 */
export function HeaderActions({
  messagesTo,
  feedTo,
  notifTo,
}: {
  messagesTo?: string;
  feedTo?: string;
  notifTo?: string;
}) {
  const { isRTL } = useI18n();
  if (!messagesTo && !feedTo && !notifTo) return null;
  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 2 }}>
      {messagesTo ? <MessagesButton to={messagesTo} /> : null}
      {feedTo ? <FeedButton to={feedTo} /> : null}
      {notifTo ? <NotificationBellButton to={notifTo} /> : null}
    </View>
  );
}
