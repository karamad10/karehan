import { type ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/useTheme";

type Props = {
  children: ReactNode;
  onPress?: () => void;
  /** Set false when content (e.g. images) manages its own insets */
  padded?: boolean;
  /** Premium/featured: amber hairline instead of the neutral one */
  highlighted?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The one card shell: posts, news, jobs, message rows all share it. */
export function Card({ children, onPress, padded = true, highlighted, style }: Props) {
  const t = useTheme();
  const shell: ViewStyle = {
    backgroundColor: t.color.surface,
    borderColor: highlighted ? t.color.accent : t.color.line,
    borderWidth: 1,
    borderRadius: t.radius.lg,
    padding: padded ? t.spacing.md : 0,
    overflow: "hidden",
    // ink-tinted shadow reads softer than black on the white canvas
    shadowColor: t.mode === "light" ? t.color.ink : "#000",
    shadowOpacity: 0.09,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  };
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [shell, style, { transform: [{ scale: pressed ? 0.99 : 1 }], opacity: pressed ? 0.96 : 1 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[shell, style]}>{children}</View>;
}
