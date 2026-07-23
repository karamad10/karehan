import { type ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../theme/useTheme";

// The supplied premium backdrops (Dubai skyline). Drop the final artwork in at
// these paths — full-bleed portrait PNGs. Until then the vector gradient below
// shows through the transparent placeholders.
//   dark  → navy skyline
//   light → cloud skyline
const PREMIUM_BG_DARK = require("../../assets/images/premium-bg.png");
const PREMIUM_BG_LIGHT = require("../../assets/images/premium-bg-light.png");

/**
 * The "spec background": a premium enterprise-SaaS backdrop rendered once per
 * screen behind the content. It shows the supplied skyline image (navy in
 * dark, cloud in light) over a matching gradient + role-tinted glow — the
 * gradient shows through only until the artwork is dropped in.
 * Prefers GPU-friendly gradients; the single bitmap is a static full-bleed layer.
 *
 * <Screen> mounts it automatically; it can also be used as an absolute fill.
 */
export function PremiumBackground({ children, glow = true }: { children?: ReactNode; glow?: boolean }) {
  const t = useTheme();
  const stops = t.gradient.paper;
  const offsets = stops.map((_, i) => (stops.length === 1 ? 0 : i / (stops.length - 1)));

  return (
    <View style={styles.root}>
      {/* 1 — vector gradient + radial glow (base layer; the whole show in light mode) */}
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="pbPaper" x1="0" y1="0" x2="0" y2="1">
            {stops.map((color, i) => (
              <Stop key={i} offset={offsets[i]} stopColor={color} stopOpacity={1} />
            ))}
          </LinearGradient>
          <RadialGradient id="pbGlow" cx="0.5" cy="0.16" rx="0.7" ry="0.5">
            <Stop offset="0" stopColor={t.gradient.glow} stopOpacity={t.mode === "dark" ? 0.16 : 0.1} />
            <Stop offset="1" stopColor={t.gradient.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#pbPaper)" />
        {glow ? <Rect x="0" y="0" width="100%" height="100%" fill="url(#pbGlow)" /> : null}
      </Svg>

      {/* 2 — the supplied skyline artwork (per mode, full-bleed) */}
      <Image
        source={t.mode === "dark" ? PREMIUM_BG_DARK : PREMIUM_BG_LIGHT}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
      {/* Soft scrim so content stays legible over the light artwork's white sky. */}
      {t.mode === "light" ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(247,249,252,0.35)" }]} pointerEvents="none" />
      ) : null}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
