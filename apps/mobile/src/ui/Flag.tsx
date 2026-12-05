import { Platform, Text as RNText, View } from "react-native";
import { useTheme } from "../theme/useTheme";

/**
 * A country marker.
 *
 * Classic draws the flag emoji in the system font. Refresh draws the ISO code
 * in a small bordered tag instead: it matches the type-led look, takes a
 * fixed narrow width, and cannot fail the way emoji do where no emoji font is
 * available (the iOS 26.3 simulator renders every emoji as "?" boxes).
 */
export function Flag({ emoji, size, code }: { emoji: string; size: number; code?: string }) {
  const t = useTheme();
  if (t.design === "refresh" && code) {
    return (
      <View
        style={{
          borderWidth: 1,
          borderColor: t.color.line,
          borderRadius: t.radius.xs,
          paddingHorizontal: 4,
          paddingVertical: 1,
          backgroundColor: t.color.surface2,
        }}
      >
        <RNText style={{ fontSize: 10, lineHeight: 13, letterSpacing: 0.6, color: t.color.muted, fontFamily: t.font.family.uiMedium }}>
          {code}
        </RNText>
      </View>
    );
  }
  return (
    <RNText
      allowFontScaling={false}
      style={{ fontSize: size, lineHeight: Math.round(size * 1.25), fontFamily: Platform.OS === "ios" ? "System" : undefined }}
    >
      {emoji}
    </RNText>
  );
}
