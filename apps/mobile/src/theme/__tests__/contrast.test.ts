import { roleTint, themes, type SemanticColors } from "../tokens";

/**
 * WCAG 2.1 relative luminance + contrast ratio.
 *
 * This suite exists because the previous palette shipped a primary button at
 * 2.54:1 and a secondary button at 2.15:1 across 35 call sites. Nothing caught
 * it, because nothing was checking. Now a token edit that breaks contrast fails
 * the build instead of the user.
 */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** AA body text. */
const TEXT = 4.5;
/** AA non-text UI (WCAG 1.4.11) — boundaries, focus rings. */
const UI = 3;

const GROUNDS: (keyof SemanticColors)[] = ["paper", "surface", "surface2"];

describe.each(["light", "dark"] as const)("%s theme", (mode) => {
  const c = themes[mode].color;

  it.each(GROUNDS)("ink, muted and subtle are readable on %s", (ground) => {
    for (const fg of ["ink", "muted", "subtle"] as const) {
      expect(contrast(c[fg], c[ground])).toBeGreaterThanOrEqual(TEXT);
    }
  });

  it.each(GROUNDS)("primary, success and danger are readable as text on %s", (ground) => {
    for (const fg of ["primary", "success", "danger"] as const) {
      expect(contrast(c[fg], c[ground])).toBeGreaterThanOrEqual(TEXT);
    }
  });

  it("text on a filled surface passes", () => {
    expect(contrast(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(c.onDanger, c.danger)).toBeGreaterThanOrEqual(TEXT);
  });

  it("every tint carries a foreground that passes on it", () => {
    const pairs: [keyof SemanticColors, keyof SemanticColors][] = [
      ["primaryDeep", "primaryTint"],
      ["successDeep", "successTint"],
      ["accentDeep", "accentTint"],
      ["danger", "dangerTint"],
      ["slate", "slateTint"],
    ];
    for (const [fg, bg] of pairs) {
      expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(TEXT);
    }
  });

  it("the focus colour is visible as a boundary on every ground", () => {
    // A focused field is the one control the user is inside; its border has to
    // clear the same 3:1 bar as any other boundary, on paper, on a card and on
    // the inset fill a field sits in.
    for (const ground of GROUNDS) {
      expect(contrast(c.focus, c[ground])).toBeGreaterThanOrEqual(UI);
    }
    // And it has to be told apart from the resting border, or "focused" and
    // "not focused" look the same.
    expect(contrast(c.focus, c.fieldBorder)).toBeGreaterThan(1.2);
  });

  it("paper and surface are far enough apart for a card to have an edge", () => {
    // They were 1.03:1 in light mode — every card, sheet and field dissolved
    // into one flat white page.
    expect(contrast(c.paper, c.surface)).toBeGreaterThanOrEqual(1.1);
    expect(contrast(c.surface2, c.surface)).toBeGreaterThanOrEqual(1.1);
  });

  it("the secondary button's text passes on its own fill", () => {
    // secondary = surface2 ground, primary border, primaryDeep label.
    expect(contrast(c.primaryDeep, c.surface2)).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(c.primary, c.surface2)).toBeGreaterThanOrEqual(UI);
  });

  it("field borders and focus rings meet the 3:1 UI threshold", () => {
    // `line` is a hairline divider, not a boundary — it is ~1.2:1 by design and
    // must never be used as a control border. `fieldBorder` exists for that.
    expect(contrast(c.fieldBorder, c.surface)).toBeGreaterThanOrEqual(UI);
    expect(contrast(c.fieldBorder, c.surface2)).toBeGreaterThanOrEqual(UI);
    expect(contrast(c.primary, c.surface)).toBeGreaterThanOrEqual(UI);
  });

  it("raw accent is never used as text — accentDeep is", () => {
    // #F47B20 is about 2.6:1 on light paper. It is a fill and a logo colour only.
    expect(contrast(c.accentDeep, c.accentTint)).toBeGreaterThanOrEqual(TEXT);
  });

  it("both role badges pass", () => {
    for (const role of ["seeker", "employer"] as const) {
      const { bg, fg } = roleTint[mode][role];
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(TEXT);
    }
  });
});
