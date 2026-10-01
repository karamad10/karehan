import { Pressable, View } from "react-native";
import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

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
}: {
  symbol: HeaderSymbol;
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
        width: 40,
        height: 40,
        borderRadius: t.radius.pill,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? t.color.surface2 : "transparent",
      })}
    >
      <SymbolView name={symbol} tintColor={t.color.ink} size={t.icon.md} style={{ width: t.icon.md, height: t.icon.md }} />
      {badge > 0 ? (
        <View
          style={{
            position: "absolute",
            top: 2,
            right: isRTL ? undefined : 2,
            left: isRTL ? 2 : undefined,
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
