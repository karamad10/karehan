import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

export type BadgeTone = "neutral" | "brand" | "success" | "danger" | "premium";

/**
 * The one non-interactive label geometry: status, role, premium, counts.
 *
 * Replaces seven near-identical pill geometries (2/8, 3/9, 4/10, 6/12 …) that
 * had drifted across StatusPill, RoleBadge, JobCard and four screens. Never
 * pressable and never focusable — if it can be tapped it is a <Chip>.
 */
export function Badge({ label, tone = "neutral" }: { label: string; tone?: BadgeTone }) {
  const t = useTheme();
  const tones: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: t.color.slateTint, fg: t.color.slate },
    brand: { bg: t.color.primaryTint, fg: t.color.primaryDeep },
    success: { bg: t.color.successTint, fg: t.color.successDeep },
    danger: { bg: t.color.dangerTint, fg: t.color.danger },
    // The ONLY place accent appears in the UI. `accent` itself is 2.74:1 on
    // paper and can never carry text, so the label uses accentDeep.
    premium: { bg: t.color.accentTint, fg: t.color.accentDeep },
  };
  const c = tones[tone];
  return (
    <View
      style={{
        height: 22,
        paddingHorizontal: t.spacing.sm,
        borderRadius: t.radius.pill,
        backgroundColor: c.bg,
        alignSelf: "flex-start",
        justifyContent: "center",
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          color: c.fg,
          fontSize: t.font.size.micro,
          lineHeight: t.font.line.micro,
          fontFamily: t.font.family.uiBold,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
