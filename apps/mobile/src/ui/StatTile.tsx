import type { ReactNode } from "react";
import { Pressable, View, type ViewStyle } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/**
 * One of the four stat tiles on the Welcome / dashboard summary card
 * (spec: Welcome section). Tappable when `onPress` is given.
 *
 * The tile is a single flex item — Pressable *is* the tile rather than wrapping
 * it — because nesting the basis inside a Pressable would apply `flexBasis` to
 * the column (cross) axis and squash the height instead of setting the width.
 */
export function StatTile({
  value, label, icon, onPress, tone = "ink", labelLines = 2,
}: {
  value: number | string;
  label: string;
  icon?: IconName;
  onPress?: () => void;
  tone?: "ink" | "accent" | "primary" | "success";
  /** Cap the label to one line (ellipsis instead of wrapping) so this tile's
   *  value lands at the same height as its neighbours in the row, when a
   *  longer label would otherwise wrap and push it down. Defaults to 2 —
   *  full label, wrapping as needed — for every other tile. */
  labelLines?: 1 | 2;
}) {
  const t = useTheme();
  const i18n = useI18n();

  const tile: ViewStyle = {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: 0,
    backgroundColor: t.color.surface2,
    borderRadius: t.radius.lg,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.sm,
    gap: t.spacing.xs,
  };

  const content: ReactNode = (
    <>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.xs }}>
        {icon ? <Icon name={icon} size={t.icon.sm} color={t.color.muted} /> : null}
        <Text
          raw
          numberOfLines={labelLines}
          style={{
            flex: 1,
            fontSize: t.font.size.meta,
            lineHeight: t.font.line.meta,
            color: t.color.muted,
            fontFamily: t.font.family.ui,
          }}
        >
          {i18n.t(label)}
        </Text>
      </View>
      <Text
        raw
        style={{
          fontSize: t.font.size.display,
          lineHeight: t.font.line.display,
          // A zero is not news: colour is for numbers that need a look, so a
          // 0 sits in plain muted ink whatever the tile's tone.
          color: value === 0 || value === "0" ? t.color.muted : t.color[tone],
          fontFamily: t.font.family.display,
        }}
      >
        {value}
      </Text>
    </>
  );

  // Labelled even when it is not a button: without this a screen reader reads
  // the caption and the number as two unrelated strings, and on a 2x2 grid of
  // tiles there is nothing to tell the listener which number went with which
  // caption. Same phrasing as the pressable branch below.
  if (!onPress) {
    return (
      <View style={tile} accessible accessibilityLabel={`${i18n.t(label)}: ${value}`}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${i18n.t(label)}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => [tile, { opacity: pressed ? 0.75 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

/** Wrapping row so four tiles lay out 2x2 on a phone and 4-up on a tablet. */
export function StatTileRow({ children }: { children: ReactNode }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        flexWrap: "wrap",
        gap: t.spacing.sm,
      }}
    >
      {children}
    </View>
  );
}
