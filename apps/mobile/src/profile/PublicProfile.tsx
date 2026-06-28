import { View } from "react-native";
import { Screen, Display, Text, Avatar, Button, Chip, RoleBadge, SkeletonList, SectionCard, EmptyState } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { usePublicProfile } from "./usePublicProfile";

function Count({ value, label }: { value: number; label: string }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  return (
    <View style={{ alignItems: "center" }}>
      <Text raw style={{ fontFamily: t.font.family.display, fontSize: 18, color: t.color.ink }}>{value}</Text>
      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{tr(label)}</Text>
    </View>
  );
}

/** Viewable profile card for any user, with a follow toggle. */
export function PublicProfile({ userId }: { userId?: string }) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const { data, isLoading, isError, toggleFollow } = usePublicProfile(userId);

  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  if (isError || !data) return <Screen><EmptyState icon="person" title="Profile unavailable" body="We couldn't load this profile." /></Screen>;

  const isEmployer = data.role === "employer";
  const name =
    data.full_name || data.company_name || (isEmployer ? tr("Employer") : tr("Job seeker"));
  const roleKey = isEmployer ? "employer" : data.role === "admin" ? "admin" : "seeker";

  return (
    <Screen scroll>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 14 }}>
        <Avatar uri={data.avatar_url} monogram={(name[0] ?? "•").toUpperCase()} size={72} />
        <View style={{ flex: 1, gap: 4 }}>
          <Display raw style={{ fontSize: 22 }}>{name}</Display>
          <RoleBadge role={roleKey as "employer" | "seeker" | "admin"} />
          {data.headline || data.industry ? (
            <Text raw style={{ color: t.color.muted }}>{data.headline ?? data.industry}</Text>
          ) : null}
          {data.location ? (
            <Text raw style={{ color: t.color.muted, fontSize: 12 }}>{data.location}</Text>
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.lg }}>
        <Count value={data.follower_count} label="Followers" />
        <Count value={data.following_count} label="Following" />
      </View>

      {data.is_self ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{tr("This is your public profile.")}</Text>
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
          <Text raw style={{ color: t.color.ink }}>{data.company_name}</Text>
          {data.industry ? <Text raw style={{ color: t.color.muted, fontSize: 12 }}>{data.industry}</Text> : null}
        </SectionCard>
      ) : null}

      {!isEmployer && data.experience.length ? (
        <SectionCard label="Experience" icon="briefcase">
          <View style={{ gap: 10 }}>
            {data.experience.map((e, i) => (
              <View key={`${e.title}-${i}`}>
                <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{e.title}</Text>
                <Text raw style={{ color: t.color.muted, fontSize: 12 }}>
                  {`${e.company} · ${e.start_date?.slice(0, 4) ?? ""}${e.is_current ? ` — ${tr("Present")}` : e.end_date ? ` — ${e.end_date.slice(0, 4)}` : ""}`}
                </Text>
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
