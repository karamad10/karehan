import type { TextStyle } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

/**
 * "TalentSouq" with "Souq" in the Triovate orange — the same wordmark as the
 * website's logo (TalentSouq-ui components/logo.tsx). The orange is the colour
 * the two brands share (report RPT-2026-014 §4).
 *
 * A logotype, so the accent may carry these letters (WCAG exempts logos); it
 * still never carries body text. One Text node: reads and matches as
 * "TalentSouq", and stays Latin and untranslated in Arabic.
 */
export function Wordmark({ size, style }: { size: number; style?: TextStyle }) {
  const t = useTheme();
  return (
    <Text
      raw
      style={[
        { fontFamily: t.font.family.display, fontSize: size, lineHeight: Math.round(size * 1.25), color: t.color.ink },
        style,
      ]}
    >
      Talent
      <Text raw style={{ color: t.color.accent }}>
        Souq
      </Text>
    </Text>
  );
}
