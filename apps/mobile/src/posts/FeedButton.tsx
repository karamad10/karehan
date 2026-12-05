import { useRouter } from "expo-router";
import { HeaderIconButton } from "../ui/HeaderIconButton";
import { useI18n } from "../i18n/useI18n";

/**
 * The feed header action — network posts and job news, previously embedded
 * at the top of Home. Pulled out for the same reason Messages was: it is a
 * destination, not part of the dashboard you land on.
 */
export function FeedButton({ to, caption, active }: { to: string; caption?: boolean; active?: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <HeaderIconButton
      // People's posts and job news: a stack of posts reads as a feed, a
      // newspaper alone read as "news" to testers.
      symbol={{ ios: "text.bubble", android: "dynamic_feed", web: "dynamic_feed" }}
      label={t("Feed")}
      caption={caption ? "Feed" : undefined}
      active={active}
      onPress={() => router.push(to as never)}
    />
  );
}
