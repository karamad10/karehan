import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "../ui";

/**
 * The measurement vocabulary of the TalentAi tab.
 *
 * Every number on this screen is a proportion of something — how well a match
 * fits, how much of the market asks for a skill, how much of that asking the
 * viewer answers. A bare "78%" makes the reader do the comparing; a filled
 * track does it for them, and puts every figure on the screen on one visual
 * scale so they can be read against each other at a glance.
 *
 * Plain views, no animation: these render inside lists, and a spring per row is
 * a lot of work for a bar that is not going to change while you look at it.
 */

/** Clamp anything the data hands us into a drawable 0–1. */
function ratio(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/**
 * A horizontal proportion bar.
 *
 * `tone` carries meaning, not decoration: "primary" is the viewer's own
 * strength, "muted" is context they are being measured against.
 *
 * There is deliberately no attention colour. `accent` is the logo orange and
 * belongs to Featured/Premium alone, and a skill you have not listed is not an
 * error, so `danger` would overstate it. Gaps are surfaced by grouping them
 * under their own heading instead — which reads faster than a colour anyway.
 */
export function Meter({
  value,
  tone = "primary",
  height = 6,
}: {
  value: number;
  tone?: "primary" | "muted";
  height?: number;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  const fill = tone === "primary" ? t.color.primary : t.color.muted;
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: t.color.surface2,
        overflow: "hidden",
        flexDirection: isRTL ? "row-reverse" : "row",
      }}
    >
      <View style={{ width: `${ratio(value) * 100}%`, backgroundColor: fill, borderRadius: height / 2 }} />
    </View>
  );
}

/**
 * A match score as a number over its own bar.
 *
 * Scores used to render as bare right-aligned text, where 91% and 34% looked
 * identical until you read them. The strongest match should be visible before
 * it is read.
 */
export function ScoreMeter({ score }: { score: number }) {
  const t = useTheme();
  const pct = Math.round(ratio(score) * 100);
  // Below a coin-flip this is a suggestion, not a match, and should not wear
  // the same confident colour as a strong one.
  const tone = pct >= 50 ? "primary" : "muted";
  return (
    <View style={{ width: 52, gap: 4, alignItems: "flex-end" }}>
      <Text
        raw
        style={{
          color: tone === "primary" ? t.color.primary : t.color.muted,
          fontSize: t.font.size.meta,
          lineHeight: t.font.line.meta,
          fontFamily: t.font.family.uiBold,
        }}
      >
        {`${pct}%`}
      </Text>
      <View style={{ width: "100%" }}>
        <Meter value={score} tone={tone} height={4} />
      </View>
    </View>
  );
}

/**
 * One skill on the supply/demand readout: the name, what share of the sample
 * asks for it, and a bar for that share.
 *
 * `status` is what turns a chart into advice — "you have this" and "you don't"
 * have to be distinguishable without reading the label.
 */
export function SkillMeterRow({
  skill,
  share,
  caption,
  status,
}: {
  skill: string;
  share: number;
  caption: string;
  status: "covered" | "gap" | "neutral";
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  const tone = status === "covered" ? "primary" : "muted";
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}>
        <Text
          raw
          numberOfLines={1}
          style={{
            flex: 1,
            color: t.color.ink,
            fontSize: t.font.size.meta,
            lineHeight: t.font.line.meta,
            fontFamily: status === "gap" ? t.font.family.uiBold : t.font.family.ui,
          }}
        >
          {skill}
        </Text>
        <Text
          raw
          style={{
            color: t.color.muted,
            fontSize: t.font.size.micro,
            lineHeight: t.font.line.micro,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {caption}
        </Text>
      </View>
      <Meter value={share} tone={tone} height={4} />
    </View>
  );
}
