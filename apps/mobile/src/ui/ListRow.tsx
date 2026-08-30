import { memo, type ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { AnimatedPressable, usePressScale } from "./Motion";
import { useI18n } from "../i18n/useI18n";
import { Avatar, type AvatarSize } from "./Avatar";
import { Text } from "./Text";

/**
 * A reusable list row: avatar/monogram + title + subtitle + optional trailing
 * node, with optional footer content below.
 *
 * `onPress` used to be bound to the title <Text> rather than the row, so tapping
 * anywhere else did nothing — which is why four screens (find-candidates,
 * matches, invites, follow-list) each hand-rolled their own pressable copy of
 * this component field for field. The whole row is now the target.
 *
 * Titles and subtitles are user-supplied (names, companies, job titles), so both
 * clamp and shrink rather than pushing the trailing node off-screen.
 */
export const ListRow = memo(function ListRow({
  avatarUri,
  monogram,
  avatarSize = "md",
  title,
  subtitle,
  trailing,
  onPress,
  tone = "surface",
  children,
}: {
  avatarUri?: string | null;
  monogram?: string;
  avatarSize?: AvatarSize;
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
  const press = usePressScale();
  const filled = tone === "surface2";
  const row = isRTL ? "row-reverse" : "row";

  const shell = {
    backgroundColor: filled ? t.color.surface2 : t.color.surface,
    borderColor: t.color.line,
    borderWidth: filled ? 0 : 1,
    borderRadius: t.radius.lg,
    padding: t.spacing.md,
    gap: t.spacing.ms,
  } as const;

  const body = (
    <>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.ms }}>
        <Avatar uri={avatarUri} monogram={(monogram ?? title[0] ?? "?").toUpperCase()} size={avatarSize} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            raw
            numberOfLines={1}
            style={{
              fontSize: t.font.size.title,
              lineHeight: t.font.line.title,
              fontFamily: t.font.family.uiBold,
              color: t.color.ink,
            }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              raw
              numberOfLines={1}
              style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {trailing}
      </View>
      {children}
    </>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[shell, press.style]}
      >
        {body}
      </AnimatedPressable>
    );
  }
  return <View style={shell}>{body}</View>;
});
