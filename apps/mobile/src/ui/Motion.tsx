import { type ReactNode } from "react";
import { Pressable, type ViewStyle } from "react-native";
import Animated, {
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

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

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Spring press feedback on the UI thread — the same feel <Button> has.
 *
 * Cards and list rows used `({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })`,
 * which is a JS-thread step change: it lands a frame late under load and has no
 * release, so a tap reads as a flicker rather than a press. Spread the result
 * onto an <AnimatedPressable>.
 */
export function usePressScale(scale = 0.98) {
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * (1 - scale), PRESS_SPRING) }],
    opacity: withTiming(1 - pressed.value * 0.06, { duration: 90 }),
  }));
  return {
    style,
    onPressIn: () => {
      pressed.value = 1;
    },
    onPressOut: () => {
      pressed.value = 0;
    },
  };
}
