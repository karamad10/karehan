import { createElement } from "react";
import { Pressable, View } from "react-native";
import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { phosphorForSymbol } from "./phosphor";

export type HeaderSymbol = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };

/**
 * One circular icon action in a screen header, with an optional unread badge.
 *
 * Both header actions — notifications and, now, messages — render through this
 * so the pair sits on a shared 40pt grid. The bell used to be a bare 28pt View
 * wrapped in a Pressable with 12pt of horizontal padding: a 52x28 tap target,
 * over-wide in one axis and under-tall in the other, and with no pressed state.
 */
export function HeaderIconButton({
  symbol,
  label,
  badge = 0,
  onPress,
  caption,
  active = false,
}: {
  /** The screen this icon leads to is the one showing: drawn in the brand colour. */
  active?: boolean;
  symbol: HeaderSymbol;
  /**
   * Print the label under the glyph. The tab headers do: three bare glyphs
   * left people guessing which one was the feed.
   */
  caption?: string;
  /** Announced label — a translation key, or a string the caller already translated. */
  label: string;
  badge?: number;
  onPress?: () => void;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(label)}
      onPress={onPress}
      // 40pt is the drawn circle; the slop takes the actual touch target to
      // ~56pt so the header icons (especially back, which sits tight against
      // the screen edge) clear the 44pt minimum comfortably.
      hitSlop={8}
      style={({ pressed }) => ({
        width: caption ? 56 : 40,
        height: caption ? 46 : 40,
        borderRadius: caption ? t.radius.md : t.radius.pill,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? t.color.surface2 : "transparent",
      })}
    >
      {(() => {
        // Design experiment: Refresh's thin icons in the header too.
        const glyph = t.design === "refresh" ? phosphorForSymbol(symbol.ios) : undefined;
        return glyph ? (
          createElement(glyph, { size: t.icon.md + 2, color: active ? t.color.accentDeep : t.color.ink, weight: active ? "fill" : "regular" })
        ) : (
          <SymbolView name={symbol} tintColor={active ? t.color.primary : t.color.ink} size={t.icon.md} style={{ width: t.icon.md, height: t.icon.md }} />
        );
      })()}
      {caption ? (
        <Text raw numberOfLines={1} style={{ color: active ? t.color.ink : t.color.muted, fontSize: 10, lineHeight: 13, marginTop: 2, fontFamily: t.font.family.uiBold }}>
          {tr(caption)}
        </Text>
      ) : null}
      {badge > 0 ? (
        <View
          style={{
            position: "absolute",
            top: caption ? 0 : 2,
            right: isRTL ? undefined : caption ? 10 : 2,
            left: isRTL ? (caption ? 10 : 2) : undefined,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: t.color.primary,
            // Rings the badge in the page ground so it reads as a separate
            // object when it overlaps the glyph, rather than merging with it.
            borderWidth: 2,
            borderColor: t.color.paper,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 3,
          }}
        >
          <Text raw style={{ color: t.color.onPrimary, fontSize: 10, lineHeight: 12, fontFamily: t.font.family.uiBold }}>
            {badge > 9 ? "9+" : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
