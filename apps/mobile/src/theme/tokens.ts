const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
const font = {
  sm: 14,
  md: 16,
  lg: 22,
  xl: 32,
  family: {
    ui: "Inter_500Medium",
    uiBold: "Inter_700Bold",
    display: "Inter_800ExtraBold",
  },
  size: { display: 32, lg: 20, title: 17, body: 15, meta: 13, micro: 12 },
};

type SemanticColors = {
  /** Screen background */
  paper: string;
  /** Cards, composer, tab bar */
  surface: string;
  /** Primary text */
  ink: string;
  /** Secondary text */
  muted: string;
  /** Hairline borders */
  line: string;
  /** The one brand color: all buttons, links, active states */
  primary: string;
  /** Text on primaryTint surfaces (monograms, selected chips) */
  primaryDeep: string;
  /** Soft brand surfaces: avatar bg, selected chips, seeker badge */
  primaryTint: string;
  /** Text/icons on primary-filled surfaces */
  onPrimary: string;
  /** Premium / Featured only — never for actions */
  accent: string;
  /** Premium badge bg, highlighted-post wash */
  accentTint: string;
  /** Positive/identity color: hired pills, verified */
  success: string;
  /** Text on successTint surfaces (monograms, status text) */
  successDeep: string;
  /** Avatar bg, company tiles, seeker badge, positive chips */
  successTint: string;
  /** Employer role badge text — reads as a neutral */
  slate: string;
  /** Employer role badge bg */
  slateTint: string;
  danger: string;
  onDanger: string;
  dangerTint: string;
};

// Palette: Dusk Purple #4A4466 · Steel Teal #6EADBC · Sage #9FCBAD · Lemon Cream #F1F7D4.
// Purple = text (light) and the background family (dark). Teal = the one action
// color — deepened to #35768A in light mode so white button text passes contrast;
// the exact #6EADBC swatch is the dark-mode action color. Sage = identity/positive.
// Lemon cream = light background + premium/highlight tints.
const lightColors: SemanticColors = {
  paper: "#FFFFFF",
  surface: "#FFFFFF",
  ink: "#4A4466",
  muted: "#777290",
  line: "#EAE9F0",
  primary: "#35768A",
  primaryDeep: "#275A6A",
  primaryTint: "#E4F0F3",
  onPrimary: "#FFFFFF",
  accent: "#6B6B21",
  accentTint: "#EDF3C8",
  success: "#9FCBAD",
  successDeep: "#3F6B52",
  successTint: "#E3F1E8",
  slate: "#5B5480",
  slateTint: "#EAE8F2",
  danger: "#DC2626",
  onDanger: "#FFFFFF",
  dangerTint: "#FBE7E4",
};

const darkColors: SemanticColors = {
  paper: "#232033",
  surface: "#2D2940",
  ink: "#F0EFF6",
  muted: "#A8A3BD",
  line: "#3D3855",
  primary: "#6EADBC",
  primaryDeep: "#9CC8D4",
  primaryTint: "#263743",
  onPrimary: "#232033",
  accent: "#F1F7D4",
  accentTint: "#3A3C2A",
  success: "#9FCBAD",
  successDeep: "#BFDFC9",
  successTint: "#2B3A33",
  slate: "#B3ABD1",
  slateTint: "#353050",
  danger: "#F08080",
  onDanger: "#2A1212",
  dangerTint: "#3A1B1B",
};

/**
 * Legacy color names. Every old accent funnels into the semantic palette so
 * un-migrated call sites stay on-brand; prefer the semantic names above.
 */
const aliases = (c: SemanticColors) => ({
  seeker: c.primary,
  employer: c.primary,
  emerald: c.primary,
  emeraldDeep: c.primaryDeep,
  tint: c.primaryTint,
  indigo: c.primary,
  indigoDeep: c.primaryDeep,
  indigoTint: c.primaryTint,
  ochre: c.accent,
  text: c.ink,
  bg: c.paper,
  border: c.line,
});

const makeTheme = (mode: "light" | "dark", colors: SemanticColors) => ({
  mode,
  color: { ...colors, ...aliases(colors) },
  spacing,
  radius,
  font,
});

export const themes = {
  light: makeTheme("light", lightColors),
  dark: makeTheme("dark", darkColors),
};

export const tokens = themes.light;
export type Tokens = typeof tokens;
