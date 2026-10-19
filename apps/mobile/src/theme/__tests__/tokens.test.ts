import { families, roleTint, themes, themesArabic, tokens } from "../tokens";

it("light and dark expose an identical colour key set", () => {
  expect(Object.keys(themes.dark.color).sort()).toEqual(Object.keys(themes.light.color).sort());
  expect(themes.light.mode).toBe("light");
  expect(themes.dark.mode).toBe("dark");
});

it("defaults to light", () => {
  expect(tokens.mode).toBe("light");
  expect(tokens.color.paper).toBe(themes.light.color.paper);
});

it("brand and success are distinct — colour has to carry meaning", () => {
  // They were byte-identical (#10B981) before the rebrand, so an Apply button,
  // a "92% match" and a "Hired" badge were the same colour.
  for (const theme of [themes.light, themes.dark]) {
    expect(theme.color.primary).not.toBe(theme.color.success);
  }
});

it("surface and surface2 are distinct so inset fields read as inset", () => {
  for (const theme of [themes.light, themes.dark]) {
    expect(theme.color.surface).not.toBe(theme.color.surface2);
  }
});

it("drops the dead token groups", () => {
  const color = tokens.color as Record<string, unknown>;
  for (const alias of ["seeker", "employer", "emerald", "indigo", "ochre", "text", "bg", "border", "tint"]) {
    expect(color[alias]).toBeUndefined();
  }
  expect((tokens as Record<string, unknown>).gradient).toBeUndefined();
});

it("exposes one type scale with a line height for every step", () => {
  const font = tokens.font as unknown as Record<string, unknown>;
  // The second, contradictory scale (font.sm/md/lg/xl) is gone.
  for (const legacy of ["sm", "md", "xl"]) expect(font[legacy]).toBeUndefined();

  expect(tokens.font.size).toEqual({ display: 28, lg: 20, title: 17, body: 15, meta: 13, micro: 11 });
  for (const step of Object.keys(tokens.font.size) as (keyof typeof tokens.font.size)[]) {
    expect(tokens.font.line[step]).toBeGreaterThan(tokens.font.size[step]);
  }
});

it("spacing carries the 12 and 48 steps whose absence caused the magic numbers", () => {
  expect(tokens.spacing).toEqual({ xs: 4, sm: 8, ms: 12, md: 16, lg: 24, xl: 32, xxl: 48 });
  // Pre-existing names keep their values so no call site silently resizes.
  expect(tokens.spacing.md).toBe(16);
  expect(tokens.spacing.sm).toBe(8);
});

it("radius follows the 4 · 8 · 12 · 24 scale plus the circle", () => {
  expect(tokens.radius).toEqual({ xs: 4, chip: 8, sm: 8, md: 12, lg: 12, xl: 24, pill: 999 });
});

// The icon scale exists so two icons in the same row are never a pixel apart.
// Four steps, ascending, none of them below the 14pt that sits next to `micro`
// text — a 13pt glyph beside an 11pt timestamp was the app's smallest target.
it("icon sizes are a short ascending scale", () => {
  const sizes = Object.values(tokens.icon);
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(14);
  expect(sizes).toHaveLength(4);
});

// Every hand-rolled pressable in the app is measured against this, so it has to
// stay at or above the platform minimum (44pt iOS, 48dp Android).
it("the tap target minimum is at least 44", () => {
  expect(tokens.tap).toBeGreaterThanOrEqual(44);
});

it("loads an Arabic-capable family for Arabic", () => {
  // Poppins had zero Arabic coverage while the app shipped a full Arabic locale.
  expect(themes.light.font.family).toBe(families.latin);
  expect(themesArabic.light.font.family).toBe(families.arabic);
  expect(families.arabic.ui).toMatch(/Arabic/);
  // Four weights, including the regular the app never had.
  expect(families.latin.ui).toMatch(/400Regular/);
});

it("role tint is the only role-dependent value, and covers both modes", () => {
  for (const mode of ["light", "dark"] as const) {
    for (const role of ["seeker", "employer"] as const) {
      expect(roleTint[mode][role].bg).toMatch(/^#/);
      expect(roleTint[mode][role].fg).toMatch(/^#/);
    }
    expect(roleTint[mode].seeker.bg).not.toBe(roleTint[mode].employer.bg);
  }
});
