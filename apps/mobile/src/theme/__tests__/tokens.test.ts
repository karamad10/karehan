import { tokens } from "../tokens";

it("exposes seeker and employer accent colours and spacing scale", () => {
  expect(tokens.color.seeker).toMatch(/^#/);
  expect(tokens.color.employer).toMatch(/^#/);
  expect(tokens.spacing.md).toBeGreaterThan(0);
  expect(tokens.radius.md).toBeGreaterThan(0);
});

it("exposes the warm-editorial palette + role accents", () => {
  expect(tokens.color.paper).toBe("#F2ECE1");
  expect(tokens.color.emerald).toBe("#1F6F5C");
  expect(tokens.color.indigo).toBe("#2B3A67");
  expect(tokens.color.ochre).toBe("#C2871C");
  expect(tokens.color.seeker).toBe(tokens.color.emerald);
  expect(tokens.color.employer).toBe(tokens.color.indigo);
  expect(tokens.font.family.display).toMatch(/Fraunces/);
});

it("exposes the canonical 6-step font size scale", () => {
  expect(tokens.font.size.display).toBe(24);
  expect(tokens.font.size.lg).toBe(18);
  expect(tokens.font.size.title).toBe(16);
  expect(tokens.font.size.body).toBe(14);
  expect(tokens.font.size.meta).toBe(12);
  expect(tokens.font.size.micro).toBe(11);
});
