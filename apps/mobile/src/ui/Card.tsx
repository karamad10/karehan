import { type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/useTheme";
import { AnimatedPressable, usePressScale } from "./Motion";

type Props = {
  children: ReactNode;
  onPress?: () => void;
  /** Set false when content (e.g. images) manages its own insets */
  padded?: boolean;
  /** Featured/Premium only — the accent hairline. Never for emphasis in general. */
  highlighted?: boolean;
  /** Nested inside another Card: filled, borderless, tighter. */
  inset?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * The one card shell.
 *
 * Depth comes from a hairline, not a shadow. Previously this component held the
 * app's ONLY two shadow declarations, so the 17 hand-rolled cards elsewhere sat
 * visibly flat beside it — three of them in the same column on the seeker home.
 * Removing the shadow makes every card in the app agree, which is most of what
 * "crowded" was.
 */
export function Card({ children, onPress, padded = true, highlighted, inset, style }: Props) {
  const t = useTheme();
  const press = usePressScale();
  const shell: ViewStyle = {
    backgroundColor: inset ? t.color.surface2 : t.color.surface,
    borderColor: highlighted ? t.color.accent : t.color.line,
    // Classic: a hairline. Refresh (design experiment): flat, with a faint lift.
    borderWidth: inset ? 0 : highlighted ? 1 : t.card.borderWidth,
    ...(inset ? null : t.card.shadow),
    borderRadius: inset ? t.radius.md : t.radius.lg,
    padding: padded ? (inset ? t.spacing.ms : t.spacing.md) : 0,
    gap: t.spacing.ms,
    // A shadow needs the box unclipped; Classic cards have none to clip.
    overflow: !inset && t.design === "refresh" ? "visible" : "hidden",
  };
  if (onPress) {
    return (
      <AnimatedPressable
        accessibilityRole="button"
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[shell, style, press.style]}
      >
        {children}
      </AnimatedPressable>
    );
  }
  return <View style={[shell, style]}>{children}</View>;
}
