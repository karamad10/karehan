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
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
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
          borderColor: value ? t.color.primary : t.color.fieldBorder,
          backgroundColor: value ? t.color.primary : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {loading ? <ActivityIndicator size="small" color={t.color.primary} /> : value ? <Icon name="check" size={14} color={t.color.onPrimary} /> : null}
      </View>
      <Text
        raw
        style={{
          flex: 1,
          color: disabled || loading ? t.color.muted : t.color.ink,
          fontSize: t.font.size.body,
          lineHeight: t.font.line.body,
        }}
      >
        {tr(label)}
      </Text>
    </Pressable>
  );
}
