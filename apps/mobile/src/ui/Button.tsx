import { Pressable, ActivityIndicator, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapLight } from "../lib/haptics";
import { PRESS_SPRING } from "./Motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Variant = "primary" | "secondary" | "ghost" | "destructive";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: Variant;
  size?: "md" | "sm";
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
}: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const v: Variant = variant ?? (accent === "danger" ? "destructive" : "primary");
  // Brand buttons: primary = solid teal; secondary = white with an orange
  // outline (never solid orange); ghost = teal text link; destructive = red.
  const colors = {
    primary: { bg: t.color.primary, fg: t.color.onPrimary, border: "transparent" },
    secondary: { bg: t.color.surface, fg: t.color.accent, border: t.color.accent },
    ghost: { bg: "transparent", fg: t.color.primary, border: "transparent" },
    destructive: { bg: t.color.danger, fg: t.color.onDanger, border: "transparent" },
  }[v];
  const bg = disabled ? (v === "ghost" ? "transparent" : t.color.line) : colors.bg;
  const fg = disabled ? t.color.muted : colors.fg;
  const borderColor = disabled ? t.color.line : colors.border;

  // Springy press feedback on the UI thread.
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * 0.04, PRESS_SPRING) }],
    opacity: withTiming(1 - pressed.value * 0.15, { duration: 90 }),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPressIn={() => (pressed.value = 1)}
      onPressOut={() => (pressed.value = 0)}
      onPress={() => {
        tapLight();
        onPress();
      }}
      style={[
        {
          minHeight: size === "sm" ? 38 : 50,
          paddingHorizontal: size === "sm" ? t.spacing.md : t.spacing.lg,
          borderRadius: t.radius.md,
          borderWidth: v === "secondary" ? 1.5 : 0,
          borderColor,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bg,
        },
        animatedStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View
          style={{
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            alignItems: "center",
            gap: 7,
          }}
        >
          {icon ? <Icon name={icon} size={size === "sm" ? 14 : 17} color={fg} /> : null}
          <Text
            raw
            style={{
              color: fg,
              fontFamily: t.font.family.uiBold,
              fontSize: size === "sm" ? t.font.size.meta : t.font.size.body,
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
