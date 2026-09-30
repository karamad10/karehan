// Grading systems for education (audit #6). A single hardcoded max doesn't fit
// every country, so the user picks a system and the grade is validated against
// it — client-side and server-side (see the education_grade migration).

// `rangeMessage` is written out rather than built from min/max: it is shown
// under the field and translated by the app, and a sentence glued together
// from numbers has no translation entry to match.
export const GRADING_SYSTEMS = [
  { key: "percentage", label: "Percentage", min: 0, max: 100, decimals: 2, rangeMessage: "Grade must be between 0 and 100" },
  { key: "gpa_4", label: "GPA (out of 4.0)", min: 0, max: 4, decimals: 2, rangeMessage: "Grade must be between 0 and 4" },
  { key: "gpa_5", label: "GPA (out of 5.0)", min: 0, max: 5, decimals: 2, rangeMessage: "Grade must be between 0 and 5" },
] as const;

// Class-based grading (UK-style) — no numeric value, a fixed set of classes.
export const GRADE_CLASSES = [
  "First Class",
  "Upper Second Class",
  "Lower Second Class",
  "Third Class",
  "Pass",
] as const;

export type GradeSystemKey = (typeof GRADING_SYSTEMS)[number]["key"] | "class";

export const GRADE_SYSTEM_OPTIONS: { key: GradeSystemKey; label: string }[] = [
  ...GRADING_SYSTEMS.map((s) => ({ key: s.key as GradeSystemKey, label: s.label })),
  { key: "class", label: "Class / Division" },
];

// The accepted range as human text, shown before the user types.
export function gradeRangeHint(system: string | null | undefined): string | null {
  const sys = GRADING_SYSTEMS.find((s) => s.key === system);
  return sys ? `${sys.min}–${sys.max}` : null;
}

// Returns an error message (untranslated key-ish) or null when valid. Both the
// system and grade are optional; a system without a grade (or vice versa) is
// treated as incomplete-but-not-invalid so the field never becomes required.
export function validateGrade(
  system: string | null | undefined,
  grade: string | null | undefined,
): string | null {
  if (!system || !grade) return null;
  if (system === "class") {
    return (GRADE_CLASSES as readonly string[]).includes(grade) ? null : "Choose a valid class";
  }
  const sys = GRADING_SYSTEMS.find((s) => s.key === system);
  if (!sys) return "Choose a grading system";
  const n = Number(grade);
  if (Number.isNaN(n)) return "Enter a number";
  if (n < sys.min || n > sys.max) return sys.rangeMessage;
  return null;
}
