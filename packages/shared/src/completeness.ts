export type CompletenessInput = {
  hasPhoto: boolean;
  hasHeadline: boolean;
  hasBio: boolean;
  experienceCount: number;
  educationCount: number;
  skillCount: number;
  hasCv: boolean;
};

export function computeCompleteness(p: CompletenessInput): number {
  let pct = 0;
  if (p.hasPhoto) pct += 15;
  if (p.hasHeadline) pct += 10;
  if (p.hasBio) pct += 15;
  if (p.experienceCount >= 1) pct += 20;
  if (p.educationCount >= 1) pct += 10;
  if (p.skillCount >= 3) pct += 15;
  if (p.hasCv) pct += 15;
  return pct;
}

export function missingSections(p: CompletenessInput): string[] {
  const m: string[] = [];
  if (!p.hasPhoto) m.push("Add a profile photo");
  if (!p.hasHeadline) m.push("Add a headline");
  if (!p.hasBio) m.push("Write a short bio");
  if (p.experienceCount < 1) m.push("Add work experience");
  if (p.educationCount < 1) m.push("Add education");
  if (p.skillCount < 3) m.push("Add at least 3 skills");
  if (!p.hasCv) m.push("Upload your CV");
  return m;
}
