import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Chip } from "./Chip";
import { Text } from "./Text";

export type PillOption = { value: string; label: string };

/**
 * A labelled row of single-select pills. Tapping the active pill clears it
 * (unless `clearable={false}`). Option labels are translation keys; a label a
 * caller already translated has no entry and passes through unchanged.
 *
 * Now renders <Chip> instead of hand-rolling its own pill. It previously
 * duplicated Chip's box exactly (6/12 padding, pill radius, 1px border) but
 * bounded it with `line` at 1.20:1 and sat at ~32pt — under the tap-target
 * minimum. That duplication was one of six competing pill geometries in the
 * app; reusing Chip means a filter row and a tag row now align optically and
 * there is one place left to change a pill.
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
    <View style={{ gap: t.spacing.sm }}>
      {label ? (
        <Text style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          flexWrap: "wrap",
          gap: t.spacing.sm,
        }}
      >
        {options.map((o) => {
          const on = selected === o.value;
          return (
            <Chip
              key={o.value}
              label={i18n.t(o.label)}
              selected={on}
              onPress={() => onSelect(on && clearable ? undefined : o.value)}
            />
          );
        })}
      </View>
    </View>
  );
}
