import { Fragment } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export type StatStripItem = {
  label: string;
  value: number | string;
  icon?: IconName;
  tone?: "ink" | "accent" | "primary" | "success";
  onPress?: () => void;
};

/**
 * The dashboard summary as one compact strip.
 *
 * It used to be a 2x2 grid of <StatTile>s: four filled boxes, 28px numerals,
 * roughly a third of the first screen — the same footprint whether the day had
 * twelve new applications or none at all, which on a fresh account is four
 * large zeros before anything actionable. The strip keeps the same four numbers
 * and the same taps, on one line, and collapses to a single sentence when every
 * value is zero because four zeros need one line, not eight.
 */
export function StatStrip({ items, quietLabel }: { items: StatStripItem[]; quietLabel: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  const allZero = items.every((item) => item.value === 0);

  if (allZero) {
    return (
      <View
        accessible
        accessibilityLabel={i18n.t(quietLabel)}
        style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}
      >
        <Icon name="chart" size={t.icon.sm} color={t.color.muted} />
        <Text style={{ flex: 1, color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {quietLabel}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ flexDirection: row, alignItems: "stretch", gap: t.spacing.ms }}
    >
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 ? <View style={{ width: 1, backgroundColor: t.color.line, marginVertical: 2 }} /> : null}
          <StripCell item={item} />
        </Fragment>
      ))}
    </ScrollView>
  );
}

function StripCell({ item }: { item: StatStripItem }) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";

  const content = (
    <>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.xs }}>
        <Text
          raw
          style={{
            fontSize: t.font.size.lg,
            lineHeight: t.font.line.lg,
            color: t.color[item.tone ?? "ink"],
            fontFamily: t.font.family.display,
          }}
        >
          {item.value}
        </Text>
        {item.icon ? <Icon name={item.icon} size={t.icon.xs} color={t.color.muted} /> : null}
      </View>
      <Text
        raw
        numberOfLines={1}
        style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.muted }}
      >
        {i18n.t(item.label)}
      </Text>
    </>
  );

  const cell = { minWidth: 92, paddingVertical: 2, gap: 2 } as const;
  if (!item.onPress) {
    return (
      <View style={cell} accessible accessibilityLabel={`${i18n.t(item.label)}: ${item.value}`}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${i18n.t(item.label)}: ${item.value}`}
      onPress={item.onPress}
      style={({ pressed }) => [cell, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}
