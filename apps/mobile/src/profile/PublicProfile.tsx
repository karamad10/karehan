import { useState } from "react";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Button, Chip, Icon, type IconName, SkeletonList, SectionCard, EmptyState } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useStartDirectMessageThread } from "../messages/useMessages";
import { usePublicProfile } from "./usePublicProfile";
import { ProfileHero } from "./ProfileHero";

type Base = "/(seeker)" | "/(employer)";

function ProfileFact({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flex: 1, minWidth: 92, padding: 12, gap: 7, borderRadius: t.radius.md, backgroundColor: t.color.surface2, borderWidth: 1, borderColor: t.color.line }}>
      <Icon name={icon} size={18} color={t.color.primary} />
      <Text raw numberOfLines={1} style={{ color: t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.meta }}>{value}</Text>
      <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{i18n.t(label)}</Text>
    </View>
  );
}

/** Viewable profile card for any user, with a follow toggle. */
export function PublicProfile({ userId, base }: { userId?: string; base: Base }) {
  const t = useTheme();
  const router = useRouter();
  const { t: tr, isRTL } = useI18n();
  const { data, isLoading, isError, toggleFollow } = usePublicProfile(userId);
  const directMessages = useStartDirectMessageThread();
  const [openingMessages, setOpeningMessages] = useState(false);

  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  if (isError || !data) return <Screen><EmptyState icon="person" title="Profile unavailable" body="We couldn't load this profile." /></Screen>;

  const isEmployer = data.role === "employer";
  const name = data.full_name || data.company_name || (isEmployer ? tr("Employer") : tr("Job seeker"));
  const roleLabel = isEmployer ? tr("Employer") : data.role === "admin" ? tr("Admin") : tr("Job seeker");
  const openList = (kind: "followers" | "following") =>
    router.push({ pathname: `${base}/follows-list`, params: { id: data.id, kind } });
  const openMessages = async () => {
    setOpeningMessages(true);
    try {
      const threadId = await directMessages.start(data.id);
      router.push({ pathname: `${base}/message-thread`, params: { threadId } });
    } catch (error: any) {
      Alert.alert(tr("Couldn't open messages"), error?.message ?? tr("Please try again."));
    } finally {
      setOpeningMessages(false);
    }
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
      />

      {data.is_self ? (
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
            <Button
              label="Message"
              icon="message"
              variant="secondary"
              loading={openingMessages}
              onPress={openMessages}
            />
          </View>
        </View>
      )}

      <SectionCard label="At a glance">
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
          <ProfileFact
            icon={isEmployer ? "company" : "briefcase"}
            value={isEmployer ? (data.industry || tr("Company")) : String(experienceCount)}
            label={isEmployer ? "Industry" : experienceCount === 1 ? "Role" : "Roles"}
          />
          <ProfileFact
            icon={isEmployer ? "people" : "skills"}
            value={isEmployer ? roleLabel : String(skillCount)}
            label={isEmployer ? "Profile type" : "Skills"}
          />
          <ProfileFact
            icon="location"
            value={data.location || tr("Not added")}
            label="Location"
          />
        </View>
      </SectionCard>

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
