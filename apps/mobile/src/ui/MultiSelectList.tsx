import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { tapSelection } from "../lib/haptics";
import { Icon } from "./Icon";
import { Text } from "./Text";

export type MultiSelectOption = {
  value: string;
  label: string;
  description?: string;
};

/**
 * Full-width checkbox rows for filter menus. Unlike chips, these keep labels,
 * supporting context, selection state, and large touch targets easy to scan.
 */
export function MultiSelectList({
  label = "Select all that apply",
  options,
  selected,
  onChange,
  mode = "multiple",
}: {
  label?: string;
  options: readonly MultiSelectOption[];
  selected: readonly string[];
  onChange: (values: string[]) => void;
  mode?: "multiple" | "single";
}) {
  const t = useTheme();
  const i18n = useI18n();
  const selectedSet = new Set(selected);

  const toggle = (value: string) => {
    tapSelection();
    if (mode === "single") {
      onChange(selectedSet.has(value) ? [] : [value]);
      return;
    }
    onChange(
      selectedSet.has(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value],
    );
  };

  return (
    <View style={{ gap: t.spacing.sm }}>
      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: t.spacing.sm,
        }}
      >
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{label}</Text>
        {selected.length ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange([])}
            hitSlop={8}
            style={{
              flexDirection: i18n.isRTL ? "row-reverse" : "row",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Text raw style={{ color: t.color.primaryDeep, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              {i18n.t("{n} selected", { n: selected.length })} · {i18n.t("Clear")}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View
        style={{
          borderWidth: 1,
          borderColor: t.color.line,
          borderRadius: t.radius.lg,
          backgroundColor: t.color.surface,
          overflow: "hidden",
        }}
      >
        {options.map((option, index) => {
          const checked = selectedSet.has(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole={mode === "multiple" ? "checkbox" : "radio"}
              accessibilityState={mode === "multiple" ? { checked } : { selected: checked }}
              accessibilityLabel={option.label}
              onPress={() => toggle(option.value)}
              style={({ pressed }) => ({
                minHeight: 52,
                paddingVertical: t.spacing.ms,
                paddingHorizontal: t.spacing.ms,
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                alignItems: "center",
                gap: t.spacing.ms,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: t.color.line,
                backgroundColor: checked ? t.color.primaryTint : pressed ? t.color.surface2 : "transparent",
              })}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: t.radius.sm,
                  borderWidth: 1.5,
                  borderColor: checked ? t.color.primary : t.color.fieldBorder,
                  backgroundColor: checked ? t.color.primary : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {checked ? <Icon name="check" size={t.icon.xs} color={t.color.onPrimary} /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  raw
                  style={{
                    color: checked ? t.color.onPrimaryTint : t.color.ink,
                    fontSize: t.font.size.body,
                    lineHeight: t.font.line.body,
                    fontFamily: checked ? t.font.family.uiBold : t.font.family.ui,
                  }}
                >
                  {option.label}
                </Text>
                {option.description ? (
                  <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
                    {option.description}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SingleSelectList({
  label = "Choose one option",
  options,
  selected,
  onSelect,
}: {
  label?: string;
  options: readonly MultiSelectOption[];
  selected: string | undefined;
  onSelect: (value: string | undefined) => void;
}) {
  return (
    <MultiSelectList
      mode="single"
      label={label}
      options={options}
      selected={selected ? [selected] : []}
      onChange={(values) => onSelect(values[0])}
    />
  );
}
