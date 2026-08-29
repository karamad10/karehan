import { View } from "react-native";
import { useI18n } from "../i18n/useI18n";
import { NotificationBellButton } from "../notifications/NotificationBellButton";
import { MessagesButton } from "../messages/MessagesButton";

/**
 * The standard pair of header actions: messages, then notifications.
 *
 * Order is fixed so the bell stays in the corner it has always occupied and
 * messages slides in beside it. Deep-import this — like TabScreen it pulls in
 * supabase via both hooks, so it is deliberately not in the ui barrel.
 */
export function HeaderActions({ messagesTo, notifTo }: { messagesTo?: string; notifTo?: string }) {
  const { isRTL } = useI18n();
  if (!messagesTo && !notifTo) return null;
  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 2 }}>
      {messagesTo ? <MessagesButton to={messagesTo} /> : null}
      {notifTo ? <NotificationBellButton to={notifTo} /> : null}
    </View>
  );
}
