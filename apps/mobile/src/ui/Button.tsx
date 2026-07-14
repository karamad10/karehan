import { Pressable, ActivityIndicator, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapLight } from "../lib/haptics";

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
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={() => {
        tapLight();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: size === "sm" ? 38 : 50,
        paddingHorizontal: size === "sm" ? t.spacing.md : t.spacing.lg,
        borderRadius: t.radius.md,
        borderWidth: v === "secondary" ? 1.5 : 0,
        borderColor,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bg,
        opacity: pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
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
    </Pressable>
  );
}
