import { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Avatar, HeroPanel, HeroChip, HeroDivider, HeroStat, HeroStatRow, Display, Text, HERO_DIM } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMyApplications } from "../applications/useMyApplications";
import { useMyInvites } from "../invites/useMyInvites";
import { useProfileIdentity } from "../profile/useProfileIdentity";

/**
 * The home identity hero — the same brand panel as the profile hero, so the two
 * primary screens read as one product.
 *
 * It also absorbs what used to be two separate cards stacked under the feed
 * header (a four-tile quick-link grid and an applications summary). The counts
 * are the same data; they now live in the hero's stat row instead of costing
 * two more containers above the first post.
 */
export function HomeHero({ roleLabel, role }: { roleLabel: string; role: "seeker" | "employer" }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const router = useRouter();
  const { name, avatarUrl } = useProfileIdentity();
  const applications = useMyApplications();
  const invites = useMyInvites();

  const greeting = useMemo(() => {
    // Date.now() is fine here — this is render-time UI copy, not persisted state.
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const total = (applications.data ?? []).length;
  const active = (applications.data ?? []).filter(
    (a: { status?: string }) => a.status && a.status !== "rejected" && a.status !== "hired",
  ).length;

  return (
    <HeroPanel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.md }}>
        <Avatar uri={avatarUrl} monogram={(name[0] ?? "?").toUpperCase()} size="lg" />
        <View style={{ flex: 1, minWidth: 0, gap: t.spacing.sm }}>
          <Text
            raw
            style={{
              color: t.color.onPrimary,
              opacity: HERO_DIM,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
            }}
          >
            {tr(greeting)}
          </Text>
          <Display
            raw
            numberOfLines={1}
            style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, color: t.color.onPrimary }}
          >
            {name}
          </Display>
          <HeroChip label={roleLabel} />
        </View>
      </View>

      {role === "seeker" ? (
        <>
          <HeroDivider />
          <HeroStatRow>
            <HeroStat value={total} label="Applications" onPress={() => router.push("/(seeker)/applications")} />
            <HeroStat value={active} label="In progress" onPress={() => router.push("/(seeker)/applications")} />
            <HeroStat
              value={invites.pendingCount}
              label="Invitations"
              onPress={() => router.push("/(seeker)/invites")}
            />
          </HeroStatRow>
        </>
      ) : null}
    </HeroPanel>
  );
}
