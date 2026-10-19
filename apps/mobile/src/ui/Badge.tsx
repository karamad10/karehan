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
 *
 * Square-ish, like every other label in the app: `radius.xs` rather than a
 * capsule. At 24pt tall a `pill` radius is a full semicircle at each end, which
 * is what made a card with a status, a role and a "Featured" badge look like
 * three sweets on a plate.
 */
export function Badge({
  label,
  tone = "neutral",
  raw,
}: {
  label: string;
  tone?: BadgeTone;
  /** The label is already translated (or is user data): skip the lookup. */
  raw?: boolean;
}) {
  const t = useTheme();
  const tones: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: t.color.slateTint, fg: t.color.slate },
    brand: { bg: t.color.primaryTint, fg: t.color.onPrimaryTint },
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
        // 24, not 22: a status label sits beside 13pt text and was reading a
        // touch squashed once the ends stopped being round.
        height: 24,
        paddingHorizontal: t.spacing.sm,
        borderRadius: t.radius.xs,
        backgroundColor: c.bg,
        alignSelf: "flex-start",
        justifyContent: "center",
      }}
    >
      <Text
        raw={raw}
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
