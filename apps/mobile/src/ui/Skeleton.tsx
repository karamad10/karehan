import { useEffect, useState } from "react";
import { Animated, Easing, View, type DimensionValue } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Card } from "./Card";
import { useI18n } from "../i18n/useI18n";

/** Pulsing placeholder bar. Compose into screen-specific skeletons. */
function Skeleton({
  width = "100%",
  height = 14,
  radius,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: object;
}) {
  const t = useTheme();
  const [pulse] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius ?? t.radius.sm,
          backgroundColor: t.color.line,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

/**
 * Generic card-shaped skeleton: avatar + text bars.
 *
 * Uses the real <Card> rather than re-creating its shell, so the placeholder and
 * the content that replaces it share a border, radius and padding. The avatar
 * block is a squircle at the Avatar radius — it was a circle (radius 20), so
 * the shape visibly changed the moment real data arrived.
 */
function SkeletonCard() {
  const t = useTheme();
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.ms }}>
        <Skeleton width={44} height={44} radius={t.radius.md} />
        <View style={{ flex: 1, gap: t.spacing.sm }}>
          <Skeleton width="55%" height={12} />
          <Skeleton width="35%" height={10} />
        </View>
      </View>
      <Skeleton width="92%" height={12} />
      <Skeleton width="70%" height={12} />
    </Card>
  );
}

/** A column of SkeletonCards for feed loading states. */
export function SkeletonList({ count = 3 }: { count?: number }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ gap: t.spacing.sm }} accessibilityLabel={i18n.t("Loading")}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}
