import { memo, type ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Avatar } from "./Avatar";
import { Text } from "./Text";

// A reusable list row: avatar/monogram + title + subtitle + an optional trailing
// node, with optional footer content (`children`) below. Unifies the rounded-card
// rows hand-rolled across matches/invites/candidates. RTL-aware.
export const ListRow = memo(function ListRow({
  avatarUri,
  monogram,
  avatarSize = 44,
  title,
  subtitle,
  trailing,
  onPress,
  tone = "surface",
  children,
}: {
  avatarUri?: string | null;
  monogram?: string;
  avatarSize?: number;
  title: string;
  subtitle?: string | null;
  trailing?: ReactNode;
  onPress?: () => void;
  /** "surface" = bordered card; "surface2" = filled (for rows inside a Card). */
  tone?: "surface" | "surface2";
  children?: ReactNode;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  const filled = tone === "surface2";
  return (
    <View
      style={{
        backgroundColor: filled ? t.color.surface2 : t.color.surface,
        borderColor: t.color.line,
        borderWidth: filled ? 0 : 1,
        borderRadius: t.radius.lg,
        padding: t.spacing.md,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
        <Avatar uri={avatarUri} monogram={(monogram ?? title[0] ?? "?").toUpperCase()} size={avatarSize} />
        <View style={{ flex: 1 }}>
          <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, color: t.color.ink }} onPress={onPress}>
            {title}
          </Text>
          {subtitle ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{subtitle}</Text> : null}
        </View>
        {trailing}
      </View>
      {children}
    </View>
  );
});
