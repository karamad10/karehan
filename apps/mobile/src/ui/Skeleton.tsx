import { useEffect, useState } from "react";
import { Animated, Easing, View, type DimensionValue } from "react-native";
import { useTheme } from "../theme/useTheme";

/** Pulsing placeholder bar. Compose into screen-specific skeletons. */
export function Skeleton({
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

/** Generic card-shaped skeleton: avatar dot + text bars in the Card shell. */
export function SkeletonCard() {
  const t = useTheme();
  return (
    <View
      style={{
        backgroundColor: t.color.surface,
        borderColor: t.color.line,
        borderWidth: 1,
        borderRadius: t.radius.lg,
        padding: t.spacing.md,
        gap: t.spacing.sm,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Skeleton width={40} height={40} radius={20} />
        <View style={{ flex: 1, gap: 6 }}>
          <Skeleton width="55%" height={12} />
          <Skeleton width="35%" height={10} />
        </View>
      </View>
      <Skeleton width="92%" height={12} />
      <Skeleton width="70%" height={12} />
    </View>
  );
}

/** A column of SkeletonCards for feed loading states. */
export function SkeletonList({ count = 3 }: { count?: number }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.sm }} accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}
