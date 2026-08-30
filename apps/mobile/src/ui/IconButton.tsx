import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";

/**
 * A tappable icon with a guaranteed 44pt target.
 *
 * The app was full of bare glyph characters used as controls — `✕` for close,
 * `‹`/`›` for a carousel, `⚙` for settings, `▤` for a file — set as text at
 * 13–22px with no accessible role, no label, and a target the size of the
 * glyph. One of them (`▤`) renders as a tofu box on fonts that lack it.
 *
 * There is no `sm` size: a visually smaller button is a smaller *icon* centred
 * in a 44pt box, never a smaller box.
 */
export function IconButton({
  icon,
  label,
  onPress,
  tone = "muted",
  size = "md",
  disabled,
  filled,
}: {
  icon: IconName;
  /** Required: this is the button's accessible name. */
  label: string;
  onPress: () => void;
  tone?: "muted" | "ink" | "primary" | "danger" | "onPrimary";
  size?: "md" | "lg";
  disabled?: boolean;
  /** Circular scrim behind the glyph, for buttons over imagery. */
  filled?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const box = size === "lg" ? 48 : 44;
  const glyph = size === "lg" ? 24 : 20;
  const color = disabled ? t.color.subtle : t.color[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={i18n.t(label)}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: box,
        height: box,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {filled ? (
        <View
          style={{
            position: "absolute",
            width: box - 8,
            height: box - 8,
            borderRadius: t.radius.pill,
            backgroundColor: t.color.surface2,
          }}
        />
      ) : null}
      <Icon name={icon} size={glyph} color={color} />
    </Pressable>
  );
}
