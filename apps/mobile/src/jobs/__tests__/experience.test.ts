import { formatExperience } from "../experience";
import { translate } from "../../i18n/translate";

it("labels every shape of range in English", () => {
  expect(formatExperience(5, 7)).toBe("5–7 yrs exp");
  expect(formatExperience(3, 3)).toBe("3 yrs exp");
  expect(formatExperience(5, null)).toBe("5+ yrs exp");
  expect(formatExperience(null, 7)).toBe("up to 7 yrs exp");
  expect(formatExperience(null, undefined)).toBeNull();
});

it("renders each shape in Arabic without English words", () => {
  const ar = (k: string, v?: Record<string, string | number>) => translate("ar", k, v);
  for (const label of [formatExperience(5, 7, ar), formatExperience(3, 3, ar), formatExperience(5, null, ar), formatExperience(null, 7, ar)]) {
    expect(label).toMatch(/خبرة/);
    expect(label).not.toMatch(/yrs|exp|up to/);
  }
});
