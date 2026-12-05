import { useRouter } from "expo-router";
import { HeaderIconButton } from "../ui/HeaderIconButton";
import { useI18n } from "../i18n/useI18n";
import { useUnreadMessageCount } from "./useMessages";

/**
 * The messages header action.
 *
 * Messages left the bottom tab bar — six tabs meant every label truncated at
 * 11px. It is a destination you enter from a notification or a profile, not one
 * you switch between, so it pairs with the bell in the header instead.
 */
export function MessagesButton({ to, caption, active }: { to: string; caption?: boolean; active?: boolean }) {
  const router = useRouter();
  const { t: tr } = useI18n();
  const unread = useUnreadMessageCount();
  return (
    <HeaderIconButton
      symbol={{ ios: "bubble.left.and.bubble.right", android: "forum", web: "forum" }}
      label={tr("Messages, {count} unread", { count: unread })}
      badge={unread}
      caption={caption ? "Messages" : undefined}
      active={active}
      onPress={() => router.push(to as never)}
    />
  );
}
