import { Children, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

/**
 * A horizontal, snapping rail of cards.
 *
 * The employer home stacked nine full-width cards in one column, so the
 * secondary ones — branding, credits — sat several screens below the fold and
 * were reached by scrolling past everything that matters more. Side by side on
 * a rail they cost one screen between them and stay visible.
 */
export function CardCarousel({ label, children }: { label?: string; children: ReactNode }) {
  const t = useTheme();
  const i18n = useI18n();
  const { width } = useWindowDimensions();
  // Wide enough to read as a card, narrow enough that the next one peeks and
  // the rail announces itself as scrollable without a scrollbar.
  const cardWidth = Math.min(300, Math.round((width - t.screenPadding * 2) * 0.82));
  const gap = t.spacing.ms;
  const items = Children.toArray(children);

  return (
    <View style={{ gap: t.spacing.sm }}>
      {label ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
          {label}
        </Text>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + gap}
        snapToAlignment="start"
        contentContainerStyle={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap }}
      >
        {items.map((child, index) => (
          <View key={index} style={{ width: cardWidth }}>
            {child}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
