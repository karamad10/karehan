import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

/**
 * Profile completeness.
 *
 * Every colour in this component used to be hardcoded and wrong: the arc
 * defaulted to `#F1F7D4` (a pale chartreuse belonging to no theme, left over
 * from a dead palette), the track to `rgba(255,255,255,0.28)` and the label to
 * `#fff` — and its only caller renders it inside a white <Card>. In light mode
 * the entire component was invisible. It is now fully tokenised, so it cannot
 * disappear in either theme.
 *
 * Kept as a ring rather than swapped for a progress bar: the ring reads as a
 * compact status at a glance beside a heading, which is exactly how the profile
 * nudge uses it. The defect was the colours, not the shape.
 */
export function CompletenessRing({
  percent,
  size = 46,
  color,
}: {
  percent: number;
  size?: number;
  /** Defaults to the brand colour. */
  color?: string;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const arc = color ?? t.color.primary;
  return (
    <View
      accessibilityLabel={i18n.t("Profile {percent}% complete", { percent: clamped })}
      style={{ width: size, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.color.line} strokeWidth={4} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={arc}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text
        raw
        maxFontSizeMultiplier={1.2}
        style={{
          position: "absolute",
          color: t.color.ink,
          // The number grows with the ring so a large ring isn't mostly empty.
          fontSize: size >= 60 ? t.font.size.title : t.font.size.meta,
          lineHeight: size >= 60 ? t.font.line.title : t.font.line.meta,
          fontFamily: t.font.family.uiBold,
        }}
      >
        {String(clamped)}
      </Text>
    </View>
  );
}
