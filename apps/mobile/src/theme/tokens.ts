const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
// TalentSouq premium shape language: cards 18–24, buttons/inputs 12–14, only
// chips/badges/avatars stay fully rounded via `pill`. Selection chips are a
// softer rounded-rect (`chip`), matching the handoff.
const radius = { sm: 8, md: 12, lg: 18, xl: 22, chip: 11, pill: 999 };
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
  size: { display: 28, lg: 20, title: 17, body: 15, meta: 13, micro: 12 },
};

type SemanticColors = {
  /** Screen background (solid fallback under <PremiumBackground>) */
  paper: string;
  /** Cards, composer, tab bar */
  surface: string;
  /** Filled inputs + nested blocks */
  surface2: string;
  /** Primary text */
  ink: string;
  /** Secondary text */
  muted: string;
  /** Hairline borders */
  line: string;
  /** The active role color: buttons, links, active states (seeker teal / employer violet) */
  primary: string;
  /** Text on primaryTint surfaces (monograms, selected chips) */
  primaryDeep: string;
  /** Soft brand surfaces: avatar bg, selected chips, role badge */
  primaryTint: string;
  /** Text/icons on primary-filled surfaces */
  onPrimary: string;
  /** Premium / Featured only — never for actions */
  accent: string;
  /** Premium badge bg, highlighted-post wash */
  accentTint: string;
  /** Positive/identity color (stays teal for BOTH roles): match %, hired, verified */
  success: string;
  /** Text on successTint surfaces */
  successDeep: string;
  /** Avatar bg, positive chips, match pills */
  successTint: string;
  /** Neutral role/label text */
  slate: string;
  /** Neutral chip/badge bg */
  slateTint: string;
  danger: string;
  onDanger: string;
  dangerTint: string;
};

type Gradients = {
  /** Filled primary button/CTA gradient */
  primary: readonly [string, string];
  /** Screen background gradient, top → bottom (2 or 3 stops) */
  paper: readonly string[];
  /** Radial glow behind the logo / hero */
  glow: string;
  /** Gold Dubai skyline outline (drop-in SVG uses this color @ ~40% opacity) */
  gold: string;
};

export type ThemeMode = "light" | "dark";
export type ThemeRole = "seeker" | "employer";

// ── Premium palette ────────────────────────────────────────────────────────
// Dark = enterprise-SaaS navy (gradient paper, translucent navy cards, teal/
// violet role accents, amber premium). Light = same layout on #F7F9FC→#EDF3FA
// with white cards. Role accents: Seeker = Emerald #10B981, Employer = Violet
// (#8B7CF6 dark / #7C6FF0 light). `success` is a fixed teal in both roles so
// "match %"/"verified"/"hired" never turn violet on employer screens.

const darkBase = {
  paper: "#071A2E",
  surface: "rgba(17,39,66,0.95)",
  surface2: "#0C1F38",
  ink: "#EAF1FB",
  muted: "#93A4BC",
  line: "#1E3B5C",
  accent: "#F59E0B",
  accentTint: "rgba(245,158,11,0.13)",
  success: "#10B981",
  successDeep: "#3FE0C0",
  successTint: "rgba(16,185,129,0.13)",
  slate: "#A7B6CC",
  slateTint: "#223350",
  danger: "#F26B6E",
  onDanger: "#2A1112",
  dangerTint: "rgba(242,107,110,0.13)",
} as const;

const lightBase = {
  paper: "#F7F9FC",
  surface: "#FFFFFF",
  surface2: "#FFFFFF",
  ink: "#071A3D",
  muted: "#64748B",
  line: "#E4E9F0",
  accent: "#F59E0B",
  accentTint: "#FFF0DC",
  success: "#10B981",
  successDeep: "#087F77",
  successTint: "#E0F4F1",
  slate: "#64748B",
  slateTint: "#E7EAEE",
  danger: "#E5484D",
  onDanger: "#FFFFFF",
  dangerTint: "#FCE7E8",
} as const;

const roleColors: Record<ThemeMode, Record<ThemeRole, Pick<SemanticColors, "primary" | "primaryDeep" | "primaryTint" | "onPrimary">>> = {
  dark: {
    seeker: { primary: "#10B981", primaryDeep: "#3FE0C0", primaryTint: "rgba(16,185,129,0.13)", onPrimary: "#04211E" },
    employer: { primary: "#8B7CF6", primaryDeep: "#B3A9F7", primaryTint: "rgba(124,111,240,0.13)", onPrimary: "#FFFFFF" },
  },
  light: {
    seeker: { primary: "#10B981", primaryDeep: "#087F77", primaryTint: "#E0F4F1", onPrimary: "#FFFFFF" },
    employer: { primary: "#7C6FF0", primaryDeep: "#5A4FD0", primaryTint: "#EEEBFD", onPrimary: "#FFFFFF" },
  },
};

const roleGradients: Record<ThemeMode, Record<ThemeRole, Gradients>> = {
  dark: {
    seeker: { primary: ["#0EA98B", "#10B981"], paper: ["#071A2E", "#0A2342", "#0D2749"], glow: "#0E5A8A", gold: "#C89B3C" },
    employer: { primary: ["#7C6FF0", "#5A6FE0"], paper: ["#0A1330", "#101A3E", "#12204A"], glow: "#7C6FF0", gold: "#C89B3C" },
  },
  light: {
    seeker: { primary: ["#0EA98B", "#10B981"], paper: ["#F7F9FC", "#EDF3FA"], glow: "#0E5A8A", gold: "#C89B3C" },
    employer: { primary: ["#7C6FF0", "#5A6FE0"], paper: ["#F7F9FC", "#EDF3FA"], glow: "#7C6FF0", gold: "#C89B3C" },
  },
};

const buildColors = (mode: ThemeMode, role: ThemeRole): SemanticColors => ({
  ...(mode === "dark" ? darkBase : lightBase),
  ...roleColors[mode][role],
});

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

const makeTheme = (mode: ThemeMode, role: ThemeRole) => {
  const colors = buildColors(mode, role);
  return {
    mode,
    role,
    color: { ...colors, ...aliases(colors) },
    gradient: roleGradients[mode][role],
    spacing,
    radius,
    font,
  };
};

// Role-aware themes. `themes[mode]` defaults to the seeker accent (used by the
// global provider + auth); `roleThemes[mode][role]` is provided per stack.
export const roleThemes = {
  light: { seeker: makeTheme("light", "seeker"), employer: makeTheme("light", "employer") },
  dark: { seeker: makeTheme("dark", "seeker"), employer: makeTheme("dark", "employer") },
};

export const themes = {
  light: roleThemes.light.seeker,
  dark: roleThemes.dark.seeker,
};

export const tokens = themes.dark;
export type Tokens = typeof tokens;
