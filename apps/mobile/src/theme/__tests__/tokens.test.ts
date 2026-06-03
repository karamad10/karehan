import { tokens } from "../tokens";

it("exposes seeker and employer accent colours and spacing scale", () => {
  expect(tokens.color.seeker).toMatch(/^#/);
  expect(tokens.color.employer).toMatch(/^#/);
  expect(tokens.spacing.md).toBeGreaterThan(0);
  expect(tokens.radius.md).toBeGreaterThan(0);
});
