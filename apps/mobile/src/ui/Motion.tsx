import { type ReactNode } from "react";
import { type ViewStyle } from "react-native";
import Animated, { FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";

// Shared spring feel for the whole app's micro-interactions. Snappy but soft —
// tuned to feel responsive on a tap without overshooting.
export const PRESS_SPRING = { mass: 0.4, damping: 14, stiffness: 320 } as const;

// Standard content entrance: a short fade + rise, optionally staggered by index
// so lists cascade in instead of popping. `layout` animates reflows (items
// added/removed, height changes) smoothly. Use for cards and non-recycled list
// rows — not for FlatList items (recycling re-triggers the entrance).
export function Appear({
  children,
  index = 0,
  style,
  disabled,
}: {
  children: ReactNode;
  index?: number;
  style?: ViewStyle;
  disabled?: boolean;
}) {
  if (disabled) {
    return <Animated.View style={style}>{children}</Animated.View>;
  }
  return (
    <Animated.View
      style={style}
      entering={FadeInDown.springify().mass(0.5).damping(16).stiffness(140).delay(Math.min(index, 8) * 45)}
      exiting={FadeOut.duration(140)}
      layout={LinearTransition.springify().mass(0.5).damping(18).stiffness(160)}
    >
      {children}
    </Animated.View>
  );
}
