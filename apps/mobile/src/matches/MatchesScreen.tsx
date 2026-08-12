import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Avatar, Card, EmptyState, ErrorState, PageTitle, SkeletonList, Text, Appear } from "../ui";
import { NotificationBellButton } from "../notifications/NotificationBellButton";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { AiMatchCard } from "../profile/AiMatchCard";
import { ProfileHelpers } from "../profile/ProfileHelpers";
import { useMatchDigest, type MatchItem } from "./useMatchDigest";
import type { MatchAudience } from "@talentsouq/shared";

// The standalone "TalentAi" hub tab. Stacks, as separate blocks: the AI
// companion (intent setup), the weekly matches, and — for seekers — the
// profile-building helpers (CV, bio, tips). Shared by both audiences.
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
        contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle title="TalentAi" eyebrow="Your AI companion" right={<NotificationBellButton to={notifTo} />} />

        {/* 1 — AI companion: describe intent + weekly matches toggle */}
        <Appear index={0}>
          <AiMatchCard audience={audience} />
        </Appear>

        {/* 2 — This week's matches */}
        <Appear index={1}>
        <Card>
          <Text raw style={{ fontSize: 10, letterSpacing: 1.4, color: t.color.muted, fontFamily: t.font.family.uiBold, marginBottom: t.spacing.sm }}>
            {i18n.t("YOUR MATCHES")}
          </Text>
          {isLoading ? <SkeletonList count={2} /> : null}
          {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
          {!isLoading && !isError && items.length === 0 ? (
            <EmptyState
              icon="premium"
              title="No matches yet"
              body={
                audience === "seeker"
                  ? "Describe what you're looking for above and turn on weekly matches — roles will appear here."
                  : "Describe who you want to hire above and turn on weekly matches — candidates will appear here."
              }
            />
          ) : null}
          {data?.summary ? (
            <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, marginBottom: t.spacing.sm }}>{data.summary}</Text>
          ) : null}
          <View style={{ gap: t.spacing.sm }}>
            {items.map((item, i) => (
              <Appear
                key={item.id}
                index={i}
                style={{ backgroundColor: t.color.surface2, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 8 }}
              >
                <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
                  <Avatar uri={item.imageUri} monogram={(item.title[0] ?? "?").toUpperCase()} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, color: t.color.ink }} onPress={() => open(item)}>
                      {item.title}
                    </Text>
                    {item.sub ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{item.sub}</Text> : null}
                  </View>
                  <Text raw style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                    {Math.round(item.score * 100)}%
                  </Text>
                </View>
                {item.reason ? <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta }}>{item.reason}</Text> : null}
              </Appear>
            ))}
          </View>
        </Card>
        </Appear>

        {/* 3 — Profile-building helpers (seeker only) */}
        {audience === "seeker" ? (
          <Appear index={2}>
            <ProfileHelpers />
          </Appear>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
