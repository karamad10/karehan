import { View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Button, Chip, Icon, type IconName, SkeletonList, SectionCard, EmptyState, InfoRows, PillButton } from "../ui";
import { AboutBlock } from "./AboutBlock";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { usePublicProfile } from "./usePublicProfile";
import { ProfileHero } from "./ProfileHero";
import { SafetyMenu } from "../safety/SafetyMenu";

type Base = "/(seeker)" | "/(employer)";

/**
 * One fact about a profile, as a line of text rather than a tile.
 *
 * This used to be three bordered boxes in their own "At a glance" card — a
 * quarter of a phone screen spent on "2 Roles, 5 Skills, Manama" while the
 * experience that actually says who the person is sat below the fold. Three
 * short facts are a caption, not a dashboard.
 */
function ProfileFact({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <Icon name={icon} size={t.icon.xs} color={t.color.muted} />
      <Text raw numberOfLines={1} style={{ color: t.color.ink, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
        {value}
      </Text>
      <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
        {i18n.t(label).toLowerCase()}
      </Text>
    </View>
  );
}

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
  // The thread is created on the first send, not here — see `ThreadScreen`.
  const openMessages = () => {
    router.push({ pathname: `${base}/message-thread`, params: { profileId: data.id, title: name } });
  };
  const experienceCount = data.experience.length;
  const skillCount = data.skills.length;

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
        bio={t.design === "refresh" ? data.bio : undefined}
      >
        {/* Refresh: the two actions as small pills on the network line. */}
        {t.design === "refresh" && !data.is_self ? (
          <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
            <PillButton
              label={data.is_following ? "Following" : "Follow"}
              icon={data.is_following ? "check" : "add"}
              tone={data.is_following ? "outline" : "solid"}
              loading={toggleFollow.isPending}
              onPress={() => toggleFollow.mutate(!data.is_following)}
            />
            <PillButton label="Message" icon="message" onPress={openMessages} />
          </View>
        ) : null}
      </ProfileHero>

      {t.design !== "refresh" ? (data.is_self ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, textAlign: "center" }}>
          {tr("This is your public profile.")}
        </Text>
      ) : (
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label={data.is_following ? "Following" : "Follow"}
              icon={data.is_following ? "verified" : "add"}
              variant={data.is_following ? "secondary" : "primary"}
              loading={toggleFollow.isPending}
              onPress={() => toggleFollow.mutate(!data.is_following)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Message" icon="message" variant="secondary" onPress={openMessages} />
          </View>
        </View>
      )) : null}

      {/* One quiet line, not a card: the facts are worth a glance and nothing
          more, and everything below them says more about the person. The
          employer's "Profile type" tile is gone entirely — it repeated the
          badge already showing in the hero. */}
      {t.design !== "refresh" ? (
      <View
        style={{
          flexDirection: isRTL ? "row-reverse" : "row",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: t.spacing.ms,
          rowGap: 6,
        }}
      >
        {isEmployer ? (
          data.industry ? <ProfileFact icon="company" value={data.industry} label="Industry" /> : null
        ) : (
          <>
            {experienceCount > 0 ? (
              <ProfileFact
                icon="briefcase"
                value={String(experienceCount)}
                label={experienceCount === 1 ? "Role" : "Roles"}
              />
            ) : null}
            {skillCount > 0 ? (
              <ProfileFact icon="skills" value={String(skillCount)} label={skillCount === 1 ? "Skill" : "Skills"} />
            ) : null}
          </>
        )}
        {data.location ? <ProfileFact icon="location" value={data.location} label="" /> : null}
      </View>
      ) : null}

      {data.bio && t.design !== "refresh" ? (
        <AboutBlock text={data.bio} emptyText="" />
      ) : null}

      {isEmployer && data.company_name ? (
        <SectionCard label="Company" icon="briefcase">
          <InfoRows rows={[{ label: "Company", value: data.company_name }, { label: "Industry", value: data.industry ? tr(data.industry) : null }]} />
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

      {/* Report the profile or block the person (guideline 1.2). */}
      {!data.is_self ? (
        <SafetyMenu
          variant="link"
          target={{ type: "profile", id: data.id }}
          user={{ id: data.id, name }}
          onBlocked={() => (router.canGoBack() ? router.back() : undefined)}
        />
      ) : null}
    </Screen>
  );
}
