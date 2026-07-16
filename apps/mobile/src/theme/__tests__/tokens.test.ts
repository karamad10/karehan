import { themes, tokens } from "../tokens";

it("exposes one shared primary that both legacy role accents funnel into (light + dark)", () => {
  for (const theme of [themes.light, themes.dark]) {
    expect(theme.color.primary).toMatch(/^#/);
    expect(theme.color.seeker).toBe(theme.color.primary);
    expect(theme.color.employer).toBe(theme.color.primary);
    expect(theme.color.emerald).toBe(theme.color.primary);
    expect(theme.color.indigo).toBe(theme.color.primary);
    expect(theme.color.ochre).toBe(theme.color.accent);
    expect(theme.color.text).toBe(theme.color.ink);
    expect(theme.color.bg).toBe(theme.color.paper);
    expect(theme.color.border).toBe(theme.color.line);
  }
});

it("light and dark themes expose identical color keys", () => {
  expect(Object.keys(themes.dark.color).sort()).toEqual(Object.keys(themes.light.color).sort());
  expect(themes.light.mode).toBe("light");
  expect(themes.dark.mode).toBe("dark");
  // the default export stays the light theme for back-compat
  expect(tokens.color.paper).toBe(themes.light.color.paper);
});

it("exposes the spacing scale and the canonical 6-step font size scale", () => {
  expect(tokens.spacing.md).toBeGreaterThan(0);
  expect(tokens.radius.md).toBeGreaterThan(0);
  expect(tokens.font.size.display).toBe(32);
  expect(tokens.font.size.lg).toBe(20);
  expect(tokens.font.size.title).toBe(17);
  expect(tokens.font.size.body).toBe(15);
  expect(tokens.font.size.meta).toBe(13);
  expect(tokens.font.size.micro).toBe(12);
  expect(tokens.font.family.display).toMatch(/Poppins/);
});
