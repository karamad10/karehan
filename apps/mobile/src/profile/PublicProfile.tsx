import { View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Button, Chip, SkeletonList, SectionCard, EmptyState } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { usePublicProfile } from "./usePublicProfile";
import { ProfileHero } from "./ProfileHero";

type Base = "/(seeker)" | "/(employer)";

/** Viewable profile card for any user, with a follow toggle. */
export function PublicProfile({ userId, base }: { userId?: string; base: Base }) {
  const t = useTheme();
  const router = useRouter();
  const { t: tr, isRTL } = useI18n();
  const { data, isLoading, isError, toggleFollow } = usePublicProfile(userId);

  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  if (isError || !data) return <Screen><EmptyState icon="person" title="Profile unavailable" body="We couldn't load this profile." /></Screen>;

  const isEmployer = data.role === "employer";
  const name = data.full_name || data.company_name || (isEmployer ? tr("Employer") : tr("Job seeker"));
  const roleLabel = isEmployer ? tr("Employer") : data.role === "admin" ? tr("Admin") : tr("Job seeker");
  const openList = (kind: "followers" | "following") =>
    router.push({ pathname: `${base}/follows-list`, params: { id: data.id, kind } });

  return (
    <Screen scroll>
      <ProfileHero
        name={name}
        avatarUrl={data.avatar_url}
        roleLabel={roleLabel}
        subtitle={data.headline ?? data.industry}
        location={data.location}
        followers={data.follower_count}
        following={data.following_count}
        onFollowers={() => openList("followers")}
        onFollowing={() => openList("following")}
      />

      {data.is_self ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, textAlign: "center" }}>
          {tr("This is your public profile.")}
        </Text>
      ) : (
        <Button
          label={data.is_following ? "Following" : "Follow"}
          icon={data.is_following ? "verified" : "add"}
          variant={data.is_following ? "secondary" : "primary"}
          loading={toggleFollow.isPending}
          onPress={() => toggleFollow.mutate(!data.is_following)}
        />
      )}

      {data.bio ? (
        <SectionCard label="About" icon="person">
          <Text raw style={{ color: t.color.ink, lineHeight: 22 }}>{data.bio}</Text>
        </SectionCard>
      ) : null}

      {isEmployer && data.company_name ? (
        <SectionCard label="Company" icon="briefcase">
          <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold }}>{data.company_name}</Text>
          {data.industry ? <Text raw style={{ color: t.color.muted, fontSize: 12, marginTop: 2 }}>{data.industry}</Text> : null}
        </SectionCard>
      ) : null}

      {!isEmployer && data.experience.length ? (
        <SectionCard label="Experience" icon="briefcase">
          <View style={{ gap: 12 }}>
            {data.experience.map((e, i) => (
              <View key={`${e.title}-${i}`} style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: 10 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.color.primary, marginTop: 6 }} />
                <View style={{ flex: 1 }}>
                  <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{e.title}</Text>
                  <Text raw style={{ color: t.color.muted, fontSize: 12 }}>
                    {`${e.company} · ${e.start_date?.slice(0, 4) ?? ""}${e.is_current ? ` — ${tr("Present")}` : e.end_date ? ` — ${e.end_date.slice(0, 4)}` : ""}`}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </SectionCard>
      ) : null}

      {!isEmployer && data.skills.length ? (
        <SectionCard label="Skills" icon="skills">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {data.skills.map((s) => <Chip key={s} label={s} />)}
          </View>
        </SectionCard>
      ) : null}
    </Screen>
  );
}
