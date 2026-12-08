export type CompletenessInput = {
  hasPhoto: boolean;
  hasHeadline: boolean;
  hasBio: boolean;
  experienceCount: number;
  educationCount: number;
  skillCount: number;
  hasCv: boolean;
};

// A profile section that contributes to completeness. `key` is stable so the UI
// can map it to the right editor; `points` is how much finishing it adds.
export type CompletenessSectionKey =
  | "photo"
  | "headline"
  | "bio"
  | "experience"
  | "education"
  | "skills"
  | "cv";

export type CompletenessSection = {
  key: CompletenessSectionKey;
  label: string;
  /** The button that does it: "Add photo", not a generic "Add details". */
  action: string;
  points: number;
  done: boolean;
};

// Single source of truth for section weights + labels + done-checks. Order here
// is the display order; computeCompleteness and the nudge both derive from it.
const SECTIONS: { key: CompletenessSectionKey; label: string; action: string; points: number; done: (p: CompletenessInput) => boolean }[] = [
  { key: "experience", label: "Add work experience", action: "Add experience", points: 20, done: (p) => p.experienceCount >= 1 },
  { key: "photo", label: "Add a profile photo", action: "Add photo", points: 15, done: (p) => p.hasPhoto },
  { key: "bio", label: "Write a short bio", action: "Write bio", points: 15, done: (p) => p.hasBio },
  { key: "skills", label: "Add at least 3 skills", action: "Add skills", points: 15, done: (p) => p.skillCount >= 3 },
  { key: "cv", label: "Upload your CV", action: "Upload CV", points: 15, done: (p) => p.hasCv },
  { key: "headline", label: "Add a headline", action: "Add headline", points: 10, done: (p) => p.hasHeadline },
  { key: "education", label: "Add education", action: "Add education", points: 10, done: (p) => p.educationCount >= 1 },
];

/** How many sections make up a complete profile. */
export const COMPLETENESS_SECTION_COUNT = SECTIONS.length;

export function computeCompleteness(p: CompletenessInput): number {
  return SECTIONS.reduce((pct, s) => (s.done(p) ? pct + s.points : pct), 0);
}

// Human-readable list of what's still missing (legacy string form).
export function missingSections(p: CompletenessInput): string[] {
  return SECTIONS.filter((s) => !s.done(p)).map((s) => s.label);
}

// Weighted, highest-impact-first list of the sections still to complete —
// powers the "1 pending action → adds N%" nudge. Empty when the profile is done.
export function pendingSections(p: CompletenessInput): CompletenessSection[] {
  return SECTIONS.filter((s) => !s.done(p))
    .map((s) => ({ key: s.key, label: s.label, action: s.action, points: s.points, done: false }))
    .sort((a, b) => b.points - a.points);
}
