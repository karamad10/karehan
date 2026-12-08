import { ActivityIndicator, Pressable } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { AccentEdge } from "./AccentEdge";

/**
 * A small, unmistakable action: a rounded pill in the brand green with a thin
 * icon. `outline` (default) for secondary actions, `solid` for the main one on
 * a card. Replaces the pale-orange text chips and the filled round icon
 * buttons, which read as decoration rather than something to tap.
 */
export function PillButton({
  label,
  icon,
  onPress,
  tone = "outline",
  trailingChevron = false,
  loading,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  tone?: "outline" | "solid";
  /** A small › after the label: "this opens something". */
  trailingChevron?: boolean;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const solid = tone === "solid";
  const fg = solid ? t.color.onPrimary : t.color.primary;
  // Refresh: the same near-square, orange-edged look as Button.
  const edged = t.design === "refresh" && !disabled;
  const borderWidth = solid ? 0 : 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? tr(label)}
      onPress={onPress}
      disabled={disabled || loading}
      hitSlop={8}
      style={({ pressed }) => ({
        flexDirection: isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: 6,
        height: 32,
        paddingHorizontal: 12,
        // The scale's large radius, not `pill`: that is kept for true circles.
        borderRadius: edged ? t.radius.xs : t.radius.xl,
        borderWidth,
        ...(edged ? { [isRTL ? "borderRightWidth" : "borderLeftWidth"]: 0, overflow: "hidden" as const } : null),
        borderColor: t.color.primary,
        backgroundColor: solid ? t.color.primary : pressed ? t.color.primaryTint : "transparent",
        opacity: disabled ? 0.45 : pressed && solid ? 0.85 : 1,
      })}
    >
      {edged ? <AccentEdge isRTL={isRTL} inset={borderWidth} /> : null}
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon ? <Icon name={icon} size={t.icon.xs} color={fg} /> : null}
      <Text raw style={{ color: fg, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, fontFamily: t.font.family.uiMedium }}>
        {tr(label)}
      </Text>
      {trailingChevron ? <Icon name={isRTL ? "chevronLeft" : "chevronRight"} size={t.icon.xs} color={fg} /> : null}
    </Pressable>
  );
}
