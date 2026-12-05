import { Platform, Text as RNText } from "react-native";

/**
 * A flag emoji in the system font. Drawn in a custom text face, some families
 * (Instrument Sans, under the Refresh design) render regional-indicator pairs
 * as two empty boxes instead of handing them to the emoji font.
 */
export function Flag({ emoji, size }: { emoji: string; size: number }) {
  return (
    <RNText
      allowFontScaling={false}
      style={{ fontSize: size, lineHeight: Math.round(size * 1.25), fontFamily: Platform.OS === "ios" ? "System" : undefined }}
    >
      {emoji}
    </RNText>
  );
}
