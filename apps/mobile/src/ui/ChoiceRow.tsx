import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon } from "./Icon";
import { Text } from "./Text";

/**
 * A choice field drawn as a row: label on one side, the current value and a
 * chevron on the other, a hairline under it. Used by the select, country and
 * date fields under the Refresh design, so a form of choices reads like a
 * summary of the answers rather than a stack of empty-looking boxes.
 */
export function ChoiceRow({
  label,
  value,
  placeholder = "Select",
  leading,
  onPress,
  onClear,
  error,
}: {
  /** Translation key. */
  label: string;
  /** Already-translated display value; empty shows the placeholder. */
  value?: string | null;
  placeholder?: string;
  /** Shown before the value (a flag). */
  leading?: ReactNode;
  onPress: () => void;
  onClear?: () => void;
  error?: string;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  return (
    <View style={{ gap: t.spacing.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr(label)}: ${value || tr(placeholder)}`}
        onPress={onPress}
        style={({ pressed }) => ({
          flexDirection: row,
          alignItems: "center",
          gap: t.spacing.ms,
          minHeight: 46,
          borderBottomWidth: 1,
          borderBottomColor: error ? t.color.danger : t.color.line,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.meta + 1, lineHeight: t.font.line.meta, flexShrink: 0 }}>
          {tr(label)}
        </Text>
        <View style={{ flex: 1, minWidth: 0, flexDirection: row, alignItems: "center", justifyContent: "flex-end", gap: t.spacing.xs }}>
          {value ? leading : null}
          <Text
            raw
            numberOfLines={1}
            style={{
              flexShrink: 1,
              color: value ? t.color.ink : t.color.subtle,
              fontSize: t.font.size.meta + 1,
              lineHeight: t.font.line.meta,
              textAlign: isRTL ? "left" : "right",
            }}
          >
            {value || tr(placeholder)}
          </Text>
        </View>
        {value && onClear ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Clear")} hitSlop={8} onPress={(e) => { e.stopPropagation(); onClear(); }}>
            <Icon name="close" size={t.icon.sm} color={t.color.subtle} />
          </Pressable>
        ) : null}
        <Icon name={isRTL ? "chevronLeft" : "chevronRight"} size={t.icon.xs} color={t.color.muted} />
      </Pressable>
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{tr(error)}</Text> : null}
    </View>
  );
}
