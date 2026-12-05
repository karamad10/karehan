import { HeaderIconButton } from "./HeaderIconButton";
import { useI18n } from "../i18n/useI18n";

/** The notifications header action. See HeaderIconButton for the shared shell. */
export function NotificationBell({ unread = 0, onPress, caption, active }: { unread?: number; onPress?: () => void; caption?: boolean; active?: boolean }) {
  const { t: tr } = useI18n();
  return (
    <HeaderIconButton
      symbol={{ ios: "bell", android: "notifications", web: "notifications" }}
      label={tr("Notifications, {count} unread", { count: unread })}
      badge={unread}
      caption={caption ? "Alerts" : undefined}
      active={active}
      onPress={onPress}
    />
  );
}
