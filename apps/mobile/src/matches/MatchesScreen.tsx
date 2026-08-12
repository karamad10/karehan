import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Avatar, EmptyState, ErrorState, PageTitle, SkeletonList, Text } from "../ui";
import { NotificationBellButton } from "../notifications/NotificationBellButton";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMatchDigest, type MatchItem } from "./useMatchDigest";
import type { MatchAudience } from "@talentsouq/shared";

// The AI companion's results screen — shared by seeker and employer. Reads the
// latest weekly digest and lists each ranked match with the AI's one-line
// reason; tapping opens the job (seeker) or the candidate profile (employer).
export function MatchesScreen({ audience }: { audience: MatchAudience }) {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, isError, isRefetching, refetch } = useMatchDigest(audience);
  const base = audience === "seeker" ? "/(seeker)" : "/(employer)";
  const notifTo = `${base}/notifications` as const;

  const open = (item: MatchItem) => {
    if (audience === "seeker") router.push({ pathname: "/(seeker)/job-detail", params: { id: item.id } });
    else router.push({ pathname: "/(employer)/user", params: { id: item.id } });
  };

  const items = data?.items ?? [];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle title="Your matches" eyebrow="AI companion" right={<NotificationBellButton to={notifTo} />} />

        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}

        {!isLoading && !isError && items.length === 0 ? (
          <EmptyState
            icon="premium"
            title="No matches yet"
            body={
              audience === "seeker"
                ? "Describe what you're looking for on your profile and turn on weekly matches — your AI companion will bring roles here."
                : "Describe who you want to hire on your profile and turn on weekly matches — your AI companion will surface candidates here."
            }
          />
        ) : null}

        {data?.summary ? (
          <View style={{ backgroundColor: t.color.surface2, borderRadius: t.radius.lg, padding: t.spacing.md }}>
            <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>{data.summary}</Text>
          </View>
        ) : null}

        {items.map((item) => (
          <View
            key={item.id}
            style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 10 }}
          >
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
              <Avatar uri={item.imageUri} monogram={(item.title[0] ?? "?").toUpperCase()} size={44} />
              <View style={{ flex: 1 }}>
                <Text
                  raw
                  style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}
                  onPress={() => open(item)}
                >
                  {item.title}
                </Text>
                {item.sub ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{item.sub}</Text> : null}
              </View>
              <Text raw style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                {Math.round(item.score * 100)}%
              </Text>
            </View>
            {item.reason ? <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta }}>{item.reason}</Text> : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
