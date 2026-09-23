import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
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
        contentContainerStyle={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          gap,
          // Every card the height of the tallest. Without this the rail was a
          // ragged bottom edge — a card with one line of copy ended halfway up
          // its neighbour, which read as a rendering fault rather than a
          // shorter card.
          alignItems: "stretch",
        }}
      >
        {items.map((child, index) => (
          <View key={index} style={{ width: cardWidth }}>
            {/* The stretch above sizes this wrapper; `flex: 1` is what makes
                the card inside it actually fill that height. Components that
                do not take a `style` simply ignore it. */}
            {isValidElement(child)
              ? cloneElement(child as ReactElement<{ style?: unknown }>, {
                  style: [(child.props as { style?: unknown }).style, { flex: 1 }],
                })
              : child}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
