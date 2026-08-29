import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Avatar, Display, Text, Icon, HeroPanel, HeroChip, HeroDivider, HeroStat, HeroStatRow, HERO_DIM, HERO_VEIL } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

const HERO_AVATAR = 96;
const HERO_AVATAR_FRAME = HERO_AVATAR + 6;

/**
 * Brand identity hero shared by the public profile and the user's own profile.
 *
 * Same props, same data — this is a purely visual rebuild. It was the most
 * off-scale file in the app (radius 26/34/15, padding 20, gaps 18/14/6/28,
 * fontSize 22/20) and, more seriously, it mixed the `onPrimary` token with six
 * hardcoded `rgba(255,255,255,…)` values — so in dark mode the name rendered
 * near-black while the subtitle beside it rendered white. Everything now
 * derives from the token via <HeroPanel>.
 */
export function ProfileHero({
  name,
  avatarUrl,
  roleLabel,
  subtitle,
  location,
  followers,
  following,
  onFollowers,
  onFollowing,
  onEditAvatar,
  avatarBusy,
  children,
}: {
  name: string;
  avatarUrl?: string | null;
  roleLabel: string;
  subtitle?: string | null;
  location?: string | null;
  followers: number;
  following: number;
  onFollowers?: () => void;
  onFollowing?: () => void;
  /** When set (own profile) the avatar becomes tappable to edit. */
  onEditAvatar?: () => void;
  avatarBusy?: boolean;
  children?: ReactNode;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const onP = t.color.onPrimary;

  return (
    <HeroPanel>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.md }}>
        <Pressable
          accessibilityRole={onEditAvatar ? "button" : undefined}
          accessibilityLabel={onEditAvatar ? tr("Edit photo") : undefined}
          disabled={!onEditAvatar}
          onPress={onEditAvatar}
          style={{
            width: HERO_AVATAR_FRAME,
            height: HERO_AVATAR_FRAME,
            padding: 3,
            borderRadius: t.radius.lg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: onP,
              opacity: HERO_VEIL,
              borderRadius: t.radius.lg,
            }}
          />
          <Avatar uri={avatarUrl} monogram={(name[0] ?? "?").toUpperCase()} size={HERO_AVATAR} />
          {onEditAvatar ? (
            <View
              style={{
                position: "absolute",
                bottom: 0,
                right: isRTL ? undefined : 0,
                left: isRTL ? 0 : undefined,
                width: 32,
                height: 32,
                borderRadius: t.radius.pill,
                backgroundColor: t.color.primary,
                borderWidth: 2,
                borderColor: onP,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {avatarBusy ? <ActivityIndicator size="small" color={onP} /> : <Icon name="edit" size={14} color={onP} />}
            </View>
          ) : null}
        </Pressable>

        <View
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: HERO_AVATAR_FRAME,
            justifyContent: "center",
            gap: t.spacing.sm,
            alignItems: isRTL ? "flex-end" : "flex-start",
          }}
        >
          <Display
            raw
            numberOfLines={2}
            style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, color: onP }}
          >
            {name}
          </Display>
          <HeroChip label={roleLabel} />
          {subtitle ? (
            <Text
              raw
              numberOfLines={1}
              style={{ color: onP, opacity: HERO_DIM, fontSize: t.font.size.body, lineHeight: t.font.line.body }}
            >
              {subtitle}
            </Text>
          ) : null}
          {location ? (
            <Text
              raw
              numberOfLines={1}
              style={{ color: onP, opacity: HERO_DIM, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
            >
              {location}
            </Text>
          ) : null}
        </View>
      </View>

      <HeroDivider />

      <HeroStatRow trailing={children}>
        <HeroStat value={followers} label="Followers" onPress={onFollowers} />
        <HeroStat value={following} label="Following" onPress={onFollowing} />
      </HeroStatRow>
    </HeroPanel>
  );
}
