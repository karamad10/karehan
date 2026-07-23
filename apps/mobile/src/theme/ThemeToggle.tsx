import { useState } from "react";
import { Pressable } from "react-native";
import { useTheme, useThemePreference } from "./useTheme";
import { Icon } from "../ui/Icon";
import { tapSelection } from "../lib/haptics";
import { useI18n } from "../i18n/useI18n";

/**
 * Compact sun/moon theme switcher. Shows the current mode (moon = dark, sun =
 * light) and toggles to the other on tap. A rounded-square icon button with
 * hover (web) and press feedback — a simpler alternative to the three-way
 * <ThemeSwitcher> for headers.
 */
export function ThemeToggle({ size = 34 }: { size?: number }) {
  const t = useTheme();
  const { setPreference } = useThemePreference();
  const { t: translate } = useI18n();
  const [hovered, setHovered] = useState(false);
  const isDark = t.mode === "dark";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={translate(isDark ? "Switch to light theme" : "Switch to dark theme")}
      hitSlop={10}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={() => {
        tapSelection();
        setPreference(isDark ? "light" : "dark");
      }}
      style={({ pressed }) => {
        const active = pressed || hovered;
        return {
          width: size,
          height: size,
          borderRadius: 10, // rounded-square, smooth edges
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: active ? t.color.primaryTint : t.color.surface2,
          borderWidth: 1,
          borderColor: active ? t.color.primary : t.color.line,
          transform: [{ scale: pressed ? 0.92 : 1 }],
        };
      }}
    >
      <Icon name={isDark ? "moon" : "sun"} size={Math.round(size * 0.52)} color={t.color.ink} />
    </Pressable>
  );
}
