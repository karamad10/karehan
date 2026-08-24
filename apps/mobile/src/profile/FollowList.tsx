import { Pressable, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { Screen, Avatar, Text, RoleBadge, SkeletonList, EmptyState } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useFollowList, type FollowListItem } from "./usePublicProfile";

/** Followers / following list. `base` is the stack root for row navigation. */
export function FollowList({
  userId,
  kind,
  base,
}: {
  userId?: string;
  kind: "followers" | "following";
  base: "/(seeker)" | "/(employer)";
}) {
  const t = useTheme();
  const router = useRouter();
  const { t: tr, isRTL } = useI18n();
  const { data, isLoading } = useFollowList(userId, kind);

  if (isLoading) return <Screen><SkeletonList count={5} /></Screen>;
  if (!data?.length)
    return (
      <Screen>
        <EmptyState
          icon="people"
          title={kind === "followers" ? "No followers yet" : "Not following anyone yet"}
          body={kind === "followers" ? "When people follow this profile they'll show up here." : "Profiles they follow will appear here."}
        />
      </Screen>
    );

  const roleKey = (r: FollowListItem["role"]) => (r === "employer" ? "employer" : r === "admin" ? "admin" : "seeker");

  return (
    <Screen>
      <Animated.FlatList
        itemLayoutAnimation={LinearTransition.springify().mass(0.5).damping(18).stiffness(160)}
        data={data}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ gap: t.spacing.sm }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const name = item.full_name || (item.role === "employer" ? tr("Employer") : tr("Job seeker"));
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={name}
              onPress={() => router.push({ pathname: `${base}/user`, params: { id: item.id } })}
              style={({ pressed }) => ({
                flexDirection: isRTL ? "row-reverse" : "row",
                alignItems: "center",
                gap: 12,
                padding: t.spacing.md,
                backgroundColor: t.color.surface,
                borderWidth: 1,
                borderColor: t.color.line,
                borderRadius: t.radius.lg,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Avatar uri={item.avatar_url} monogram={(name[0] ?? "•").toUpperCase()} size={44} />
              <View style={{ flex: 1, gap: 4, alignItems: isRTL ? "flex-end" : "flex-start" }}>
                <Text raw numberOfLines={1} style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{name}</Text>
                {item.headline ? (
                  <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: 12 }}>{item.headline}</Text>
                ) : (
                  <RoleBadge role={roleKey(item.role)} />
                )}
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}
