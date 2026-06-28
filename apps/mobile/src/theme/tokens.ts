const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
// Sage shape language: rounder than before — pills everywhere, large editorial
// card radii, filled inputs at 16.
const radius = { sm: 12, md: 16, lg: 22, pill: 999 };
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

// Palette: "Sage" — warm editorial green. Calm cream backdrop, white cards, a
// single deep-green action color (#2F5D50) used for all buttons/links/active
// states, with a soft green tint for fills. Pro/featured uses a muted ochre —
// never for actions. Danger is a warm terracotta. Dark mode derives the green
// by mixing the accent toward white and the tint toward the dark background.
const lightColors: SemanticColors = {
  paper: "#F1EFE6",
  surface: "#FFFFFF",
  surface2: "#FAF9F3",
  ink: "#1C2420",
  muted: "#5A625A",
  line: "#E2E0D4",
  primary: "#2F5D50",
  primaryDeep: "#264B41",
  primaryTint: "#E8EFE9",
  onPrimary: "#FFFFFF",
  accent: "#9A6312",
  accentTint: "#F4ECD6",
  success: "#2F5D50",
  successDeep: "#264B41",
  successTint: "#E8EFE9",
  slate: "#5A625A",
  slateTint: "#ECEAE0",
  danger: "#C0492F",
  onDanger: "#FFFFFF",
  dangerTint: "#F7E7E2",
};

const darkColors: SemanticColors = {
  paper: "#141815",
  surface: "#1D2320",
  surface2: "#232A26",
  ink: "#ECEFE9",
  muted: "#AEB5AC",
  line: "#2E352F",
  primary: "#76948C",
  primaryDeep: "#8FA8A0",
  primaryTint: "#28312D",
  onPrimary: "#0E1512",
  accent: "#D8B45A",
  accentTint: "#2E2917",
  success: "#76948C",
  successDeep: "#8FA8A0",
  successTint: "#28312D",
  slate: "#AEB5AC",
  slateTint: "#272D29",
  danger: "#E27A60",
  onDanger: "#2A1212",
  dangerTint: "#3A2723",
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
