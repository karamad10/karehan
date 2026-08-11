import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Avatar, Display, Text, Icon } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

const HERO_AVATAR_SIZE = 96;
const HERO_AVATAR_FRAME_SIZE = HERO_AVATAR_SIZE + 6;

function Count({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} hitSlop={8} style={({ pressed }) => ({ alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text raw style={{ fontFamily: t.font.family.display, fontSize: 20, color: t.color.onPrimary }}>{value}</Text>
      <Text raw style={{ color: "rgba(255,255,255,0.72)", fontSize: t.font.size.micro }}>{tr(label)}</Text>
    </Pressable>
  );
}

/** Green identity hero shared by the public profile and the user's own profile. */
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
  // When set (own profile), the avatar becomes tappable to edit and shows a
  // camera overlay (audit #10).
  onEditAvatar?: () => void;
  avatarBusy?: boolean;
  children?: ReactNode;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const onP = t.color.onPrimary;
  const dim = "rgba(255,255,255,0.72)";
  const faint = "rgba(255,255,255,0.55)";

  return (
    <View style={{ backgroundColor: t.color.primary, borderRadius: 26, padding: 20, gap: 18 }}>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 14 }}>
        <Pressable
          accessibilityRole={onEditAvatar ? "button" : undefined}
          accessibilityLabel={onEditAvatar ? tr("Edit photo") : undefined}
          disabled={!onEditAvatar}
          onPress={onEditAvatar}
          style={{
            width: HERO_AVATAR_FRAME_SIZE,
            height: HERO_AVATAR_FRAME_SIZE,
            padding: 3,
            borderRadius: 34,
            backgroundColor: "rgba(255,255,255,0.22)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Avatar uri={avatarUrl} monogram={(name[0] ?? "•").toUpperCase()} size={HERO_AVATAR_SIZE} />
          {onEditAvatar ? (
            <View
              style={{
                position: "absolute",
                bottom: 0,
                right: isRTL ? undefined : 0,
                left: isRTL ? 0 : undefined,
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: t.color.primary,
                borderWidth: 2,
                borderColor: t.color.onPrimary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {avatarBusy ? <ActivityIndicator size="small" color={t.color.onPrimary} /> : <Icon name="edit" size={14} color={t.color.onPrimary} />}
            </View>
          ) : null}
        </Pressable>
        <View
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: HERO_AVATAR_FRAME_SIZE,
            justifyContent: "center",
            gap: 6,
            alignItems: isRTL ? "flex-end" : "flex-start",
          }}
        >
          <Display raw numberOfLines={2} style={{ fontSize: 22, lineHeight: 26, color: onP }}>{name}</Display>
          <View style={{ alignSelf: isRTL ? "flex-end" : "flex-start", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 11 }}>
            <Text raw style={{ color: onP, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{roleLabel}</Text>
          </View>
          {subtitle ? <Text raw numberOfLines={1} style={{ color: dim, fontSize: t.font.size.body }}>{subtitle}</Text> : null}
          {location ? <Text raw numberOfLines={1} style={{ color: faint, fontSize: t.font.size.meta }}>{location}</Text> : null}
        </View>
      </View>

      <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.16)" }} />

      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 28 }}>
        <Count value={followers} label="Followers" onPress={onFollowers} />
        <Count value={following} label="Following" onPress={onFollowing} />
        {children ? <View style={{ flex: 1, alignItems: isRTL ? "flex-start" : "flex-end" }}>{children}</View> : null}
      </View>
    </View>
  );
}
