import { useRouter } from "expo-router";
import { HeaderIconButton } from "../ui/HeaderIconButton";
import { useI18n } from "../i18n/useI18n";

/**
 * The feed header action — network posts and job news, previously embedded
 * at the top of Home. Pulled out for the same reason Messages was: it is a
 * destination, not part of the dashboard you land on.
 */
export function FeedButton({ to }: { to: string }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <HeaderIconButton
      symbol={{ ios: "newspaper", android: "article", web: "article" }}
      label={t("Feed")}
      onPress={() => router.push(to as never)}
    />
  );
}
