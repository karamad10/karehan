import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { useTheme } from "../theme/useTheme";

/**
 * The Gulf skyline behind the About hero.
 *
 * Drawn, not photographed. What shipped here was `bg-skyline-light.png`: a
 * 940-byte vertical gradient with no skyline in it at all, so the hero read as
 * an empty coloured band with the wordmark floating in it. A vector redraws at
 * any density (the PNG was 375px wide and soft on every phone since), themes
 * itself from the palette instead of needing a second export for dark mode,
 * and costs a few hundred bytes of JS instead of a bitmap.
 *
 * The silhouette is generic on purpose — a spire, a sail, a pair of towers, a
 * dome and a minaret — so it reads as "the Gulf" without claiming to be one
 * developer's building.
 */
export function SkylineArt({ height = 260 }: { height?: number }) {
  const t = useTheme();
  const dark = t.mode === "dark";

  // Three depths: sky, a receding back row, and the front row that meets the
  // page. Each is a flat fill — a silhouette, not an illustration.
  const skyTop = dark ? "#0B1417" : "#E4EDEF";
  const skyBottom = dark ? "#101E21" : "#F4F8F8";
  const far = dark ? "#16282B" : "#CBDEDB";
  const near = dark ? "#0E6E63" : "#0E6E63";
  const nearOpacity = dark ? 0.32 : 0.18;
  const sun = dark ? "#2FA192" : t.color.accent;

  return (
    <Svg width="100%" height={height} viewBox="0 0 375 260" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={skyTop} />
          <Stop offset="1" stopColor={skyBottom} />
        </LinearGradient>
      </Defs>

      <Rect x="0" y="0" width="375" height="260" fill="url(#sky)" />
      {/* Low sun — the one warm note, and what stops the band reading as flat. */}
      <Circle cx="286" cy="150" r="34" fill={sun} opacity={dark ? 0.22 : 0.16} />

      {/* Far row */}
      <G fill={far}>
        <Rect x="0" y="176" width="34" height="84" />
        <Rect x="30" y="158" width="26" height="102" />
        <Rect x="60" y="184" width="30" height="76" />
        {/* Dome and minaret */}
        <Path d="M112 200a16 16 0 0 1 32 0z" />
        <Rect x="112" y="198" width="32" height="62" />
        <Rect x="150" y="164" width="9" height="96" />
        <Path d="M154.5 152l6 14h-12z" />
        <Rect x="168" y="186" width="24" height="74" />
        <Rect x="198" y="170" width="18" height="90" />
        <Rect x="232" y="192" width="30" height="68" />
        <Rect x="300" y="180" width="28" height="80" />
        <Rect x="338" y="166" width="37" height="94" />
      </G>

      {/* Near row */}
      <G fill={near} opacity={nearOpacity}>
        {/* Sail */}
        <Path d="M22 260V214c0-26 16-44 40-52-14 18-20 38-20 60v38z" />
        {/* Stepped spire */}
        <Path d="M96 260v-92h16v-26h12v26h16v92z" />
        <Rect x="114" y="104" width="4" height="40" />
        {/* Twin towers */}
        <Rect x="156" y="196" width="34" height="64" />
        <Rect x="196" y="176" width="26" height="84" />
        <Rect x="203" y="160" width="12" height="20" />
        {/* Crown */}
        <Path d="M248 260v-78l20-18 20 18v78z" />
        <Rect x="310" y="204" width="44" height="56" />
        <Rect x="360" y="188" width="15" height="72" />
      </G>

      {/* The ground line the page continues from. */}
      <Rect x="0" y="256" width="375" height="4" fill={dark ? "#0E6E63" : "#0E6E63"} opacity={dark ? 0.4 : 0.24} />
    </Svg>
  );
}
