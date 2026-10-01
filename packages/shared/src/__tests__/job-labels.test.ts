import { EMPLOYMENT_TYPES, LOCATION_MODES } from "../job-types";
import {
  employmentTypeLabel,
  locationModeLabel,
  humanizeEnum,
  EMPLOYMENT_TYPE_LABELS,
  LOCATION_MODE_LABELS,
} from "../job-labels";

it("labels every known value", () => {
  for (const v of EMPLOYMENT_TYPES) expect(EMPLOYMENT_TYPE_LABELS[v]).toMatch(/^[A-Z]/);
  for (const v of LOCATION_MODES) expect(LOCATION_MODE_LABELS[v]).toMatch(/^[A-Z]/);
  expect(locationModeLabel("on_site")).toBe("On-site");
  expect(employmentTypeLabel("full_time")).toBe("Full-time");
});

it("never leaks snake_case for unknown values", () => {
  expect(employmentTypeLabel("internship_paid")).toBe("Internship paid");
  expect(humanizeEnum("on_site")).toBe("On site");
});

it("returns null for empty input", () => {
  expect(locationModeLabel(null)).toBeNull();
  expect(employmentTypeLabel("")).toBeNull();
});
