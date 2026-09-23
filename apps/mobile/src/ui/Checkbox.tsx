import { ActivityIndicator, Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon } from "./Icon";
import { Text } from "./Text";

/**
 * Checkbox row.
 *
 * Two fixes: the box was bounded with `line` (a hairline divider colour at
 * 1.20:1, illegal as a control boundary under WCAG 1.4.11) — it now uses
 * `fieldBorder`; and the whole row sat at roughly 34pt, under the 44pt minimum
 * tap target even with hitSlop.
 */
export function Checkbox({
  label,
  value,
  onValueChange,
  disabled,
  loading,
  tone = "surface",
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  /**
   * "onPrimary" for a checkbox sitting on the brand panel, where `ink` text and
   * a `primary` tick are both invisible. Every colour is still a token pair the
   * panel already uses, so it stays correct in dark mode.
   */
  tone?: "surface" | "onPrimary";
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const onHero = tone === "onPrimary";
  const mark = onHero ? t.color.onPrimary : t.color.primary;
  const markInk = onHero ? t.color.primary : t.color.onPrimary;
  const boxBorder = onHero ? t.color.onPrimary : t.color.fieldBorder;
  const labelColor = onHero
    ? t.color.onPrimary
    : disabled || loading ? t.color.muted : t.color.ink;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      disabled={disabled || loading}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      style={{
        flexDirection: isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: t.spacing.ms,
        minHeight: 44,
        paddingVertical: t.spacing.xs,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: t.radius.sm,
          borderWidth: 1.5,
          borderColor: value ? mark : boxBorder,
          backgroundColor: value ? mark : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {loading ? <ActivityIndicator size="small" color={mark} /> : value ? <Icon name="check" size={t.icon.xs} color={markInk} /> : null}
      </View>
      <Text
        raw
        style={{
          flex: 1,
          color: labelColor,
          opacity: onHero && (disabled || loading) ? 0.7 : 1,
          fontSize: t.font.size.body,
          lineHeight: t.font.line.body,
        }}
      >
        {tr(label)}
      </Text>
    </Pressable>
  );
}
