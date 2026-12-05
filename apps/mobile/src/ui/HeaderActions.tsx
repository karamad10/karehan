import { View } from "react-native";
import { useI18n } from "../i18n/useI18n";
import { NotificationBellButton } from "../notifications/NotificationBellButton";
import { MessagesButton } from "../messages/MessagesButton";
import { FeedButton } from "../posts/FeedButton";

/**
 * The standard header actions: messages, feed, then notifications — the same
 * three, captioned, on every tab. Home used to have the feed and the other tabs
 * didn't, so the header changed under the user as they switched tabs.
 *
 * `feedTo` defaults to the role's feed beside its messages route; pass
 * `feedTo={null}` to leave it out. Pushed screens (stack headers) pass
 * `compact` and keep plain glyphs.
 *
 * Order is fixed so the bell stays in the corner it has always occupied.
 * Deep-import this — like TabScreen it pulls in supabase via its hooks, so it is
 * deliberately not in the ui barrel.
 */
export function HeaderActions({
  messagesTo,
  feedTo,
  notifTo,
  compact = false,
  active,
}: {
  /** Which of the three is the screen showing (Messages, Feed or Alerts). */
  active?: "messages" | "feed" | "notifications";
  messagesTo?: string;
  feedTo?: string | null;
  notifTo?: string;
  compact?: boolean;
}) {
  const { isRTL } = useI18n();
  // Tabs get the feed by default; pushed screens keep their header to the pair.
  const feed = feedTo === null ? undefined : (feedTo ?? (compact ? undefined : messagesTo?.replace(/\/messages$/, "/feed")));
  const caption = !compact;
  if (!messagesTo && !feed && !notifTo) return null;
  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 0 }}>
      {messagesTo ? <MessagesButton to={messagesTo} caption={caption} active={active === "messages"} /> : null}
      {feed ? <FeedButton to={feed} caption={caption} active={active === "feed"} /> : null}
      {notifTo ? <NotificationBellButton to={notifTo} caption={caption} active={active === "notifications"} /> : null}
    </View>
  );
}
