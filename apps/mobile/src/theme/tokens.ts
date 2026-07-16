const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
// TalentSouq shape language: rounded-rectangle buttons/inputs/cards (not pills);
// only chips, badges and avatars stay fully rounded via `pill`.
const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
const font = {
  sm: 14,
  md: 16,
  lg: 22,
  xl: 32,
  family: {
    ui: "Poppins_500Medium",
    uiBold: "Poppins_600SemiBold",
    display: "Poppins_700Bold",
  },
  size: { display: 32, lg: 20, title: 17, body: 15, meta: 13, micro: 12 },
};

type SemanticColors = {
  /** Screen background */
  paper: string;
  /** Cards, composer, tab bar */
  surface: string;
  /** Filled inputs + nested blocks (warmer than surface) */
  surface2: string;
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

// Palette: "TalentSouq by Triovate" — deep navy #0B1F3A ink, a teal #0B968B
// primary action color (all buttons/links/active states), and warm orange
// #FF8A00 as the accent (premium/featured/secondary). Clean light-gray canvas
// with white cards. Dark mode is a deep-navy surface family with a brighter
// teal. Matches the brand logo (navy + orange) and the app style guide.
const lightColors: SemanticColors = {
  paper: "#F7F8FA",
  surface: "#FFFFFF",
  surface2: "#F2F4F7",
  ink: "#0B1F3A",
  muted: "#65707D",
  line: "#E4E7EC",
  primary: "#0BA79D",
  primaryDeep: "#087F77",
  primaryTint: "#E0F4F1",
  onPrimary: "#FFFFFF",
  accent: "#FF8A00",
  accentTint: "#FFF0DC",
  success: "#0BA79D",
  successDeep: "#087F77",
  successTint: "#E0F4F1",
  slate: "#65707D",
  slateTint: "#E7EAEE",
  danger: "#E5484D",
  onDanger: "#FFFFFF",
  dangerTint: "#FCE7E8",
};

const darkColors: SemanticColors = {
  paper: "#081426",
  surface: "#0F1F35",
  surface2: "#16273E",
  ink: "#E9EFF7",
  muted: "#93A4BC",
  line: "#223350",
  primary: "#17C2B5",
  primaryDeep: "#6FD9D0",
  primaryTint: "#123531",
  onPrimary: "#04211E",
  accent: "#FFA733",
  accentTint: "#3A2712",
  success: "#17C2B5",
  successDeep: "#6FD9D0",
  successTint: "#123531",
  slate: "#A7B6CC",
  slateTint: "#223350",
  danger: "#F26B6E",
  onDanger: "#2A1112",
  dangerTint: "#3A1E1F",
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
