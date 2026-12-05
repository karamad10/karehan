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
// Five values, down from six tokens plus sixteen hardcoded literals (2→38).
//
// `pill` is now reserved for things that are genuinely circular — avatars, the
// completeness ring, progress tracks, a notification dot. Chips, badges, tabs
// and status labels moved to `chip`/`xs`: fully-round ends on a 36pt control
// read as a toy, and a screen with three stacked rows of them (filters, status,
// skills) had no straight edge anywhere to line up against.
// The review's scale (Oct 2026): 4 · 8 · 12 · 24. `lg` stays the card radius
// name used across the app and now equals `md`; `xl` is for large panels.
const radius = { xs: 4, chip: 8, sm: 8, md: 12, lg: 12, xl: 24, pill: 999 } as const;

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
  /** Soft brand wash: selected chips, avatar ground. A surface, never text. */
  primaryTint: string;
  /** Text/icons ON `primaryTint`: primaryDeep in light, ink in dark (the review's
   *  rule: tints are surfaces; text on the dark tint #3A4A46 is ink). */
  onPrimaryTint: string;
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
//
// Second pass: the separation was real but still faint on a phone outdoors, and
// `line` at 1.12:1 on paper meant a card's own hairline vanished the moment the
// card sat on the page rather than inside another card. Paper, the inset fill
// and the hairline each step down again — paper/surface 1.03 → 1.18, inset/card
// 1.14 → 1.28, hairline/card 1.16 → 1.40. `muted` and `subtle` darken a notch
// to hold AA on the now-darker inset ground rather than only just clearing it.
const light: SemanticColors = {
  paper: "#E7EDF0",
  surface: "#FFFFFF",
  surface2: "#DCE5E9",
  ink: "#0B1B23",
  muted: "#48575F",
  subtle: "#526067",
  line: "#D2DCE0",
  fieldBorder: "#75838A",
  primary: "#0E6E63",
  focus: "#0B7F72",
  focusRing: "#BFE3DD",
  primaryDeep: "#0B5A51",
  primaryTint: "#D3E8E3",
  onPrimaryTint: "#0B5A51",
  onPrimary: "#FFFFFF",
  accent: "#EA7C20",
  accentDeep: "#8A4B0A",
  accentTint: "#F8E4D2",
  success: "#177344",
  successDeep: "#14663D",
  successTint: "#D6E9DE",
  slate: "#48575F",
  slateTint: "#DDE4E7",
  danger: "#B42318",
  onDanger: "#FFFFFF",
  dangerTint: "#F8DED9",
};

const dark: SemanticColors = {
  paper: "#070C0E",
  surface: "#141D21",
  surface2: "#232E33",
  ink: "#E8EDEE",
  muted: "#9BA9AE",
  subtle: "#8B989D",
  line: "#2F3B40",
  fieldBorder: "#7A888D",
  primary: "#33AC9C",
  focus: "#5CD0BE",
  focusRing: "#24544E",
  primaryDeep: "#48BCAB",
  primaryTint: "#3A4A46",
  onPrimaryTint: "#E8EDEE",
  onPrimary: "#04211E",
  accent: "#EA7C20",
  accentDeep: "#EF9748",
  accentTint: "#3A2E22",
  success: "#3BAE71",
  successDeep: "#55C68C",
  successTint: "#17321F",
  slate: "#9BA9AE",
  slateTint: "#232E33",
  danger: "#F0706A",
  onDanger: "#2A0F0D",
  dangerTint: "#351814",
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

// ── Icon sizes ─────────────────────────────────────────────────────────────
// Nine distinct sizes (11,12,13,14,15,16,18,19,20,22,24,26) had accumulated
// across the screens, so two icons sitting in the same row of the same card
// were routinely a pixel or three apart. Four steps, each tied to what the
// icon sits next to:
//   xs  next to `micro` text (11pt) — timestamps, counters
//   sm  next to `meta`/`body` text — the default, inline with a label
//   md  a standalone control the finger aims at
//   lg  the anchor of a card header or an empty state
const icon = { xs: 14, sm: 16, md: 20, lg: 24 } as const;

/** Minimum touch target. Anything pressable is at least this tall AND wide,
 *  either by its own box or by `hitSlop`. Apple asks 44, Android 48dp. */
const tap = 44;

/** Shadows are for genuinely floating surfaces only. Cards use a hairline. */
const elevation = {
  raised: { shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  overlay: { shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: -4 }, elevation: 16 },
} as const;

// ── Design experiment: "Refresh" ──────────────────────────────────────────
// A second look, switchable at runtime from the Design lab (dev builds only),
// so the two can be compared on the same screens. Calmer and more editorial:
// large regular-weight headlines with tight tracking, medium (not bold)
// titles, deep forest-green ink instead of near-black, flat white cards on a
// warm light grey, near-square corners and thin outline icons.
export type DesignName = "classic" | "refresh";
export type RefreshFont = "bricolage" | "schibsted" | "instrument";

/** Display + text pairs for the Refresh look. All four slots are real loaded weights. */
export const refreshFamilies: Record<RefreshFont, FontFamilySet> = {
  // Characterful display over a clean text face.
  bricolage: {
    display: "BricolageGrotesque_500Medium",
    ui: "InstrumentSans_400Regular",
    uiMedium: "InstrumentSans_500Medium",
    uiBold: "InstrumentSans_500Medium",
  },
  schibsted: {
    display: "SchibstedGrotesk_500Medium",
    ui: "SchibstedGrotesk_400Regular",
    uiMedium: "SchibstedGrotesk_500Medium",
    uiBold: "SchibstedGrotesk_500Medium",
  },
  instrument: {
    display: "InstrumentSans_500Medium",
    ui: "InstrumentSans_400Regular",
    uiMedium: "InstrumentSans_500Medium",
    uiBold: "InstrumentSans_500Medium",
  },
};

/** Arabic under Refresh: the same Plex family, with the lighter weight hierarchy. */
const refreshArabic: FontFamilySet = {
  display: "IBMPlexSansArabic_500Medium",
  ui: "IBMPlexSansArabic_400Regular",
  uiMedium: "IBMPlexSansArabic_500Medium",
  uiBold: "IBMPlexSansArabic_500Medium",
};

const refreshFont = {
  size: { display: 32, lg: 22, title: 17, body: 15, meta: 13, micro: 11 },
  line: { display: 38, lg: 28, title: 23, body: 23, meta: 19, micro: 15 },
  tracking: { display: -0.9, lg: -0.4 },
} as const;

const refreshRadius = { xs: 2, chip: 4, sm: 4, md: 6, lg: 6, xl: 12, pill: 999 } as const;

const refreshLight: SemanticColors = {
  paper: "#F3F3F1",
  surface: "#FFFFFF",
  surface2: "#EFF3F6",
  ink: "#0F3D35",
  muted: "#46605A",
  subtle: "#566C67",
  line: "#E2E6E4",
  fieldBorder: "#7E8E8A",
  primary: "#0F3D35",
  focus: "#1D7F69",
  focusRing: "#CDE7DF",
  primaryDeep: "#0A2C26",
  // Pale orange, not pale green: the soft accent (tinted buttons, selected
  // chips, funnel stages) carries the logo orange while actions stay forest.
  primaryTint: "#FCE8D6",
  onPrimaryTint: "#8A4508",
  onPrimary: "#FFFFFF",
  accent: "#EA7C20",
  accentDeep: "#8A4B0A",
  accentTint: "#FBE1CB",
  success: "#177344",
  successDeep: "#14663D",
  successTint: "#DCEDE3",
  slate: "#46605A",
  slateTint: "#E7ECEA",
  danger: "#B42318",
  onDanger: "#FFFFFF",
  dangerTint: "#F8DED9",
};

const refreshDark: SemanticColors = {
  paper: "#08110F",
  surface: "#111C19",
  surface2: "#1B2925",
  ink: "#E7F0EC",
  muted: "#A2B3AD",
  subtle: "#8FA19B",
  line: "#26342F",
  fieldBorder: "#7D8F89",
  primary: "#5CC3A5",
  focus: "#7FDCC0",
  focusRing: "#1F4A3F",
  primaryDeep: "#72CFB3",
  primaryTint: "#3A2A1C",
  onPrimaryTint: "#F5C49A",
  onPrimary: "#05201A",
  accent: "#EA7C20",
  accentDeep: "#EF9748",
  accentTint: "#3A2E22",
  success: "#3BAE71",
  successDeep: "#55C68C",
  successTint: "#17321F",
  slate: "#A2B3AD",
  slateTint: "#1B2925",
  danger: "#F0706A",
  onDanger: "#2A0F0D",
  dangerTint: "#351814",
};

/** Cards: Classic draws a hairline; Refresh lifts flat white cards with the faintest shadow. */
type CardStyle = { borderWidth: number; shadow: object };
const classicCard: CardStyle = { borderWidth: 1, shadow: {} };
const refreshCard: CardStyle = {
  borderWidth: 0,
  shadow: { shadowColor: "#0F3D35", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
};

const makeTheme = (mode: ThemeMode, family: FontFamilySet, design: DesignName = "classic") => {
  const refresh = design === "refresh";
  return {
    mode,
    design,
    color: refresh ? (mode === "dark" ? refreshDark : refreshLight) : mode === "dark" ? dark : light,
    spacing,
    screenPadding,
    blockGap,
    radius: refresh ? (refreshRadius as unknown as typeof radius) : radius,
    icon,
    tap,
    elevation,
    card: refresh ? refreshCard : classicCard,
    /** Bottom tab bar ground and the pill behind the active tab. Refresh: a warm bar, no pill. */
    tabBar: refresh
      ? mode === "dark"
        ? { bg: "#16130F", pill: "transparent", line: refreshDark.line }
        : { bg: "#FFFAF6", pill: "transparent", line: "#F3E8DE" }
      : { bg: (mode === "dark" ? dark : light).surface, pill: (mode === "dark" ? dark : light).surface2, line: (mode === "dark" ? dark : light).line },
    /**
     * Form fields. Classic: grey-filled with a heavy 1.5pt outline. Refresh:
     * white fields with a fine border on the warm page, which reads lighter
     * while the fill still marks the field.
     */
    field: refresh
      ? mode === "dark"
        ? { bg: refreshDark.surface, focusBg: refreshDark.surface, border: "#3A4A45", width: 1 }
        : { bg: "#FFFFFF", focusBg: "#FFFFFF", border: "#C5CFCB", width: 1 }
      : (() => {
          const c = mode === "dark" ? dark : light;
          return { bg: c.surface2, focusBg: c.surface, border: c.fieldBorder, width: 1.5 };
        })(),
    /** Refresh: the bare section icon carries a very slight warm accent against the forest text. */
    // The same orange as the accent numbers it sits beside (e.g. "Offers out").
    sectionIcon: refresh ? (mode === "dark" ? refreshDark.accent : refreshLight.accent) : (mode === "dark" ? dark : light).onPrimaryTint,
    /** Section headers put their icon in a tinted chip (Classic) or bare, in ink (Refresh). */
    iconChip: !refresh,
    font: { ...(refresh ? (refreshFont as unknown as typeof font) : font), family },
  };
};

export const themes = {
  light: makeTheme("light", families.latin),
  dark: makeTheme("dark", families.latin),
};

/** Arabic variants — same palette and metrics, Arabic-capable families. */
export const themesArabic = {
  light: makeTheme("light", families.arabic),
  dark: makeTheme("dark", families.arabic),
};

/** The theme for every combination the Design lab can pick. */
export function buildTheme(mode: ThemeMode, language: "en" | "ar", design: DesignName, refreshFontName: RefreshFont) {
  if (design === "classic") return (language === "ar" ? themesArabic : themes)[mode];
  return makeTheme(mode, language === "ar" ? refreshArabic : refreshFamilies[refreshFontName], "refresh");
}

export const refreshPalettes = { light: refreshLight, dark: refreshDark };

/** Light is the default. */
export const tokens = themes.light;
export type Tokens = typeof tokens;
export type { SemanticColors };
