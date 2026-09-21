// TalentSouq design tokens.
//
// Direction: calm professional. Light-first, dark at full parity. ONE brand
// colour drives every action on BOTH sides of the marketplace — role identity
// survives only in <RoleBadge> and the tab-bar icon tint, via `roleTint`.
//
// Every foreground/background pair declared here is WCAG-verified: body text
// pairs meet AA 4.5:1, UI boundaries meet 3:1. `src/theme/__tests__/contrast.test.ts`
// re-derives the ratios so a future edit cannot silently regress one.
//
// Deliberately absent (all were dead code — 0 call sites):
//   · the 12 legacy colour aliases (seeker/employer/emerald/indigo/ochre/…)
//   · the gradient/glow/"Dubai gold" group (expo-linear-gradient isn't installed)
//   · the role-forked palette + RoleThemeProvider
//   · font.{sm,md,lg,xl} — the second, contradictory type scale

// ── Spacing ────────────────────────────────────────────────────────────────
// `ms` (12) and `xxl` (48) are new. Their absence is why 237 hand-written
// spacing literals across 20 distinct values accumulated in the screens —
// 10/11/14 are overwhelmingly reaches for a missing 12. Existing names keep
// their existing values so no call site silently changes size.
const spacing = { xs: 4, sm: 8, ms: 12, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Screen edge padding. */
const screenPadding = 20;
/** Vertical gap between unrelated blocks. */
const blockGap = 24;

// ── Radius ─────────────────────────────────────────────────────────────────
// Four values, down from six tokens plus sixteen hardcoded literals (2→38).
const radius = { sm: 8, md: 10, lg: 14, pill: 999 } as const;

// ── Type ───────────────────────────────────────────────────────────────────
// One scale. Every style carries an explicit lineHeight — the app's two longest
// paragraphs previously specified neither size nor leading.
//
// Weights are the four actually loaded (400/500/600/700). React Native cannot
// synthesise a weight from a named family, so there is no "650": emphasis is
// expressed by swapping fontFamily, never by fontWeight.
const font = {
  size: {
    display: 28,
    lg: 20,
    title: 17,
    body: 15,
    meta: 13,
    micro: 11,
  },
  line: {
    display: 34,
    lg: 26,
    title: 23,
    body: 22,
    meta: 18,
    micro: 15,
  },
  tracking: {
    display: -0.56,
    lg: -0.3,
  },
} as const;

/** Latin (Inter) and Arabic (IBM Plex Sans Arabic) family sets. */
export const families = {
  latin: {
    ui: "Inter_400Regular",
    uiMedium: "Inter_500Medium",
    uiBold: "Inter_600SemiBold",
    display: "Inter_700Bold",
  },
  arabic: {
    ui: "IBMPlexSansArabic_400Regular",
    uiMedium: "IBMPlexSansArabic_500Medium",
    uiBold: "IBMPlexSansArabic_600SemiBold",
    display: "IBMPlexSansArabic_700Bold",
  },
} as const;

export type FontFamilySet = {
  ui: string;
  uiMedium: string;
  uiBold: string;
  display: string;
};

type SemanticColors = {
  /** Screen ground. Flat — there is no image behind content. */
  paper: string;
  /** Cards, sheets, tab bar. */
  surface: string;
  /** Inset fields and nested blocks. Never equal to `surface`. */
  surface2: string;
  /** Primary text. */
  ink: string;
  /** Secondary text. */
  muted: string;
  /** Tertiary text. Still AA on every ground — it is not a licence to go pale. */
  subtle: string;
  /** Hairline dividers. Decorative only — never a control boundary. */
  line: string;
  /** Control boundaries (inputs, checkboxes). `line` is 1.20:1 and illegal here. */
  fieldBorder: string;
  /** Every action, both roles. */
  primary: string;
  /** Focus. The one colour that says "this control has the keyboard/caret".
   *  Deliberately hotter than `primary` so a focused field reads as focused
   *  rather than merely branded, and ≥3:1 on every ground (WCAG 1.4.11). */
  focus: string;
  /** The soft halo drawn outside `focus`. Decorative width, never a boundary. */
  focusRing: string;
  /** Text/icons on `primaryTint`. */
  primaryDeep: string;
  /** Soft brand wash: selected chips, avatar ground. */
  primaryTint: string;
  /** Text/icons on a `primary` fill. */
  onPrimary: string;
  /** The logo orange. Featured/Premium ONLY — never an action, never an icon tint. */
  accent: string;
  /** Text on `accentTint`. Raw `accent` is 2.74:1 on paper and must never carry text. */
  accentDeep: string;
  /** Featured badge ground. */
  accentTint: string;
  /** Positive states. Deliberately NOT the same value as `primary`. */
  success: string;
  successDeep: string;
  successTint: string;
  /** Neutral label text. */
  slate: string;
  slateTint: string;
  danger: string;
  onDanger: string;
  dangerTint: string;
};

export type ThemeMode = "light" | "dark";
export type ThemeRole = "seeker" | "employer";

// Light was a near-white paper (#FAFBFC) under white cards: the two grounds
// were 1.03:1 apart, so every card, sheet and field boundary dissolved and the
// app read as one flat white page. Paper and the inset fill are now pulled
// down far enough to give the white surfaces an edge without tinting them.
const light: SemanticColors = {
  paper: "#F1F4F6",
  surface: "#FFFFFF",
  surface2: "#E8EEF0",
  ink: "#0B1B23",
  muted: "#4F5E66",
  subtle: "#5A666D",
  line: "#E7EBED",
  fieldBorder: "#75838A",
  primary: "#0E6E63",
  focus: "#0B7F72",
  focusRing: "#BFE3DD",
  primaryDeep: "#0B5A51",
  primaryTint: "#DCEDE9",
  onPrimary: "#FFFFFF",
  accent: "#EA7C20",
  accentDeep: "#8A4B0A",
  accentTint: "#FBEBDC",
  success: "#177344",
  successDeep: "#14663D",
  successTint: "#DFEEE6",
  slate: "#4F5E66",
  slateTint: "#E5EAEC",
  danger: "#B42318",
  onDanger: "#FFFFFF",
  dangerTint: "#FBE6E3",
};

const dark: SemanticColors = {
  paper: "#090E10",
  surface: "#151D20",
  surface2: "#1D262A",
  ink: "#E8EDEE",
  muted: "#93A1A6",
  subtle: "#828F94",
  line: "#232D31",
  fieldBorder: "#6E7C81",
  primary: "#2FA192",
  focus: "#4FC4B2",
  focusRing: "#1F4A45",
  primaryDeep: "#45B3A3",
  primaryTint: "#162B29",
  onPrimary: "#04211E",
  accent: "#EA7C20",
  accentDeep: "#EA7C20",
  accentTint: "#33291F",
  success: "#35A167",
  successDeep: "#4FBE85",
  successTint: "#12281A",
  slate: "#93A1A6",
  slateTint: "#1D262A",
  danger: "#EA6058",
  onDanger: "#2A0F0D",
  dangerTint: "#2B1210",
};

/**
 * The ONLY place the two sides of the marketplace differ visually. Used by
 * <RoleBadge> and the tab-bar icon tint — never by a button, link or action.
 */
export const roleTint: Record<ThemeMode, Record<ThemeRole, { bg: string; fg: string }>> = {
  light: {
    seeker: { bg: "#E6F2F0", fg: "#0E6E63" },
    employer: { bg: "#ECEFF5", fg: "#3B4E7A" },
  },
  dark: {
    seeker: { bg: "#162B29", fg: "#45B3A3" },
    employer: { bg: "#1D2433", fg: "#9FB0D4" },
  },
};

/** Shadows are for genuinely floating surfaces only. Cards use a hairline. */
const elevation = {
  raised: { shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  overlay: { shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: -4 }, elevation: 16 },
} as const;

const makeTheme = (mode: ThemeMode, family: FontFamilySet) => ({
  mode,
  color: mode === "dark" ? dark : light,
  spacing,
  screenPadding,
  blockGap,
  radius,
  elevation,
  font: { ...font, family },
});

export const themes = {
  light: makeTheme("light", families.latin),
  dark: makeTheme("dark", families.latin),
};

/** Arabic variants — same palette and metrics, Arabic-capable families. */
export const themesArabic = {
  light: makeTheme("light", families.arabic),
  dark: makeTheme("dark", families.arabic),
};

/** Light is the default. */
export const tokens = themes.light;
export type Tokens = typeof tokens;
export type { SemanticColors };
