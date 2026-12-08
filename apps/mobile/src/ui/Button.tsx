import { Pressable, ActivityIndicator, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapLight } from "../lib/haptics";
import { PRESS_SPRING } from "./Motion";
import { AccentEdge } from "./AccentEdge";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Variant = "primary" | "secondary" | "ghost" | "destructive" | "onPrimary";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: Variant;
  /** `xs`: a compact row action (34pt tall, tap area padded back to 44). */
  size?: "md" | "sm" | "xs";
  /** Stretch to the parent's width, so a column of buttons lines up. */
  fill?: boolean;
  icon?: IconName;
  /** @deprecated role accents are gone — both roles share the primary; "danger" maps to the destructive variant */
  accent?: "seeker" | "employer" | "danger";
};

export function Button({
  label,
  onPress,
  disabled,
  loading,
  variant,
  size = "md",
  icon,
  accent,
  fill,
}: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const v: Variant = variant ?? (accent === "danger" ? "destructive" : "primary");
  // primary   = solid brand
  // secondary = the brand's quiet half: a filled inset ground, a brand border
  //   and brand-deep text. It used to be `surface` (pure white) with a grey
  //   hairline, which on a white card was a rectangle of nothing — the single
  //   biggest reason the app read as "everything is white". It is NOT painted
  //   with `accent` (the premium amber): accent is Featured-only.
  // ghost     = brand text link
  // destructive = solid danger
  // onPrimary = the inverse: for a button sitting ON the brand panel, where a
  //   `primary` button would be invisible against its own background. Both
  //   colours are the same pair the panel already uses, swapped, so it stays
  //   correct in dark mode where `onPrimary` is a near-black.
  const colors = {
    primary: { bg: t.color.primary, fg: t.color.onPrimary, border: "transparent" },
    // Refresh: an outline on whatever it sits on, no grey-blue fill.
    secondary: { bg: t.design === "refresh" ? "transparent" : t.color.surface2, fg: t.color.primaryDeep, border: t.color.primary },
    ghost: { bg: "transparent", fg: t.color.primary, border: "transparent" },
    destructive: { bg: t.color.danger, fg: t.color.onDanger, border: "transparent" },
    onPrimary: { bg: t.color.onPrimary, fg: t.color.primary, border: "transparent" },
  }[v];
  // Disabled on the brand panel cannot use `line` (a paper-surface hairline) —
  // it disappears into the panel. Dim the same inverse fill instead.
  const disabledBg = v === "ghost" ? "transparent" : v === "onPrimary" ? t.color.onPrimary : t.color.line;
  const bg = disabled ? disabledBg : colors.bg;
  const fg = disabled ? (v === "onPrimary" ? t.color.primary : t.color.muted) : colors.fg;
  const borderColor = disabled ? t.color.line : colors.border;
  // Refresh: primary and secondary buttons are near-square with a thin orange
  // edge on the leading side (see AccentEdge); it replaces the border there.
  const edged = t.design === "refresh" && !disabled && (v === "primary" || v === "secondary");
  const borderWidth = v === "secondary" ? (edged ? 1 : 1.5) : 0;

  // Springy press feedback on the UI thread.
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * 0.04, PRESS_SPRING) }],
    opacity: withTiming(1 - pressed.value * 0.15, { duration: 90 }),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={i18n.t(label)}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      hitSlop={size === "xs" ? 5 : undefined}
      onPressIn={() => (pressed.value = 1)}
      onPressOut={() => (pressed.value = 0)}
      onPress={() => {
        tapLight();
        onPress();
      }}
      style={[
        {
          // 44 is the platform minimum tap target; `sm` was 38 and shipped
          // below it everywhere it was used.
          minHeight: size === "xs" ? 34 : size === "sm" ? 44 : 48,
          paddingHorizontal: size === "xs" ? t.spacing.sm : size === "sm" ? t.spacing.md : t.spacing.lg,
          alignSelf: fill ? "stretch" : undefined,
          borderRadius: edged ? t.radius.xs : t.radius.md,
          borderWidth,
          ...(edged ? { [i18n.isRTL ? "borderRightWidth" : "borderLeftWidth"]: 0, overflow: "hidden" as const } : null),
          borderColor,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bg,
          opacity: disabled && v === "onPrimary" ? 0.55 : 1,
        },
        animatedStyle,
      ]}
    >
      {edged ? <AccentEdge isRTL={i18n.isRTL} inset={borderWidth} /> : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View
          style={{
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            alignItems: "center",
            gap: size === "xs" ? 5 : 7,
          }}
        >
          {icon ? <Icon name={icon} size={size === "xs" ? 11 : size === "sm" ? 14 : 17} color={fg} /> : null}
          <Text
            raw
            numberOfLines={size === "xs" ? 1 : undefined}
            adjustsFontSizeToFit={size === "xs"}
            style={{
              color: fg,
              fontFamily: t.font.family.uiBold,
              fontSize: size === "md" ? t.font.size.body : size === "xs" ? t.font.size.meta - 1 : t.font.size.meta,
              textAlign: "center",
            }}
          >
            {i18n.t(label)}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}
