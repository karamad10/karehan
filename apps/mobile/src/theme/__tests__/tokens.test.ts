import { tokens } from "../tokens";

it("exposes seeker and employer accent colours and spacing scale", () => {
  expect(tokens.color.seeker).toMatch(/^#/);
  expect(tokens.color.employer).toMatch(/^#/);
  expect(tokens.spacing.md).toBeGreaterThan(0);
  expect(tokens.radius.md).toBeGreaterThan(0);
});

it("exposes the professional palette + role accents", () => {
  expect(tokens.color.paper).toBe("#F4F6F9");
  expect(tokens.color.emerald).toBe("#047857");
  expect(tokens.color.indigo).toBe("#1E40AF");
  expect(tokens.color.ochre).toBe("#B45309");
  expect(tokens.color.seeker).toBe(tokens.color.emerald);
  expect(tokens.color.employer).toBe(tokens.color.indigo);
  expect(tokens.font.family.display).toMatch(/HankenGrotesk/);
});

it("exposes the canonical 6-step font size scale", () => {
  expect(tokens.font.size.display).toBe(28);
  expect(tokens.font.size.lg).toBe(20);
  expect(tokens.font.size.title).toBe(17);
  expect(tokens.font.size.body).toBe(15);
  expect(tokens.font.size.meta).toBe(13);
  expect(tokens.font.size.micro).toBe(12);
});
