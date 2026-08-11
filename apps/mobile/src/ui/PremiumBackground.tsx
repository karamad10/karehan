import { type ReactNode } from "react";
import { ImageBackground, StyleSheet } from "react-native";
import { useTheme } from "../theme/useTheme";

// The supplied premium backdrops (Dubai skyline over navy / cloud). Full-bleed
// portrait PNGs that already include the gradient + skyline.
const PREMIUM_BG_DARK = require("../../assets/images/bg-skyline-dark.png");
const PREMIUM_BG_LIGHT = require("../../assets/images/bg-skyline-light.png");

/**
 * The "spec background": the supplied skyline artwork rendered full-bleed behind
 * a screen's content (navy in dark, cloud in light), over a matching solid
 * fallback that shows for the instant before the image decodes. Content is
 * passed as children so it layers cleanly on top of the image.
 */
// The light artwork frames its skyline higher than the dark one; nudge it down
// (translate only — crops the floor off-screen rather than leaving a gap) so
// both themes place the skyline at the same height.
const LIGHT_IMAGE_ADJUST = { transform: [{ translateY: 55 }] } as const;
// Fallback behind the nudged light image = its own sky color, so the strip
// revealed at the top by the translate blends in seamlessly (no visible cut).
const LIGHT_SKY = "#D5DCEC";

export function PremiumBackground({ children }: { children?: ReactNode }) {
  const t = useTheme();
  const isDark = t.mode === "dark";
  return (
    <ImageBackground
      source={isDark ? PREMIUM_BG_DARK : PREMIUM_BG_LIGHT}
      resizeMode="cover"
      imageStyle={isDark ? undefined : LIGHT_IMAGE_ADJUST}
      style={[styles.root, { backgroundColor: isDark ? t.color.paper : LIGHT_SKY }]}
    >
      {children}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
