import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { tapSelection } from "../lib/haptics";

export type PillOption = { value: string; label: string };

/**
 * A labelled row of single-select pills. Tapping the active pill clears it (unless
 * `clearable={false}`). Used across the search filter screens and the seeker
 * details form. Option labels are already translated by the caller.
 */
export function PillPicker({
  label,
  options,
  selected,
  onSelect,
  clearable = true,
}: {
  label?: string;
  options: readonly PillOption[];
  selected: string | undefined;
  onSelect: (value: string | undefined) => void;
  clearable?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{label}</Text> : null}
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
        {options.map((o) => {
          const on = selected === o.value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tapSelection();
                onSelect(on && clearable ? undefined : o.value);
              }}
            >
              <View
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderRadius: t.radius.pill,
                  borderWidth: 1,
                  borderColor: on ? t.color.primary : t.color.line,
                  backgroundColor: on ? t.color.primaryTint : "transparent",
                }}
              >
                <Text raw style={{ fontSize: t.font.size.meta, color: on ? t.color.primaryDeep : t.color.muted }}>
                  {o.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
