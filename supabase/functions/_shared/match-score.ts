// The Phase 2 match score (R2): 0–100 for one candidate against one job (or
// one employer brief), with a one-line reason built from the same factors.
//
// Used by CV Match (a seeker's CV against every live job) and Quick Hire (an
// employer's four answers against every visible candidate). Pure, no imports,
// so the Edge Functions and the unit tests (packages/shared) run the same code.
//
// Five factors, weighted from app_settings.match_weights (defaults below, the
// Phase 2 document's 40/20/15/15/10). Each factor scores 0..1, or null when
// the data to judge it is missing. A null factor counts as half marks: an
// unfilled profile field should cost a little, never sink a good match.
//
// One rule beyond the weights: a relevance gate (see scoreMatch) so a job in a
// different line of work cannot score well on salary and location alone.
//
// Not yet: the "missing must-have licence caps at 50" rule. Licences are
// free-text certificates today; it lands when they become structured.

export type MatchWeights = {
  skills: number;
  qualifications: number;
  location_visa: number;
  salary: number;
  activity: number;
};

export const DEFAULT_WEIGHTS: MatchWeights = {
  skills: 40,
  qualifications: 20,
  location_visa: 15,
  salary: 15,
  activity: 10,
};

export type ExperienceLevel = "entry" | "mid" | "senior" | "executive";
export type EducationLevel = "high_school" | "diploma" | "bachelors" | "masters" | "phd";
export type VisaStatus = "own_visa" | "needs_sponsorship" | "transferable" | "visit_visa";

export type MatchCandidate = {
  title?: string | null;
  skills: string[];
  years?: number | null;
  educationLevel?: EducationLevel | null;
  location?: string | null;
  visa?: VisaStatus | null;
  /** Monthly. */
  expectedSalary?: number | null;
  expectedSalaryCurrency?: string | null;
  lastActiveAt?: string | null;
};

export type MatchTarget = {
  title: string;
  skills: string[];
  experienceMin?: number | null;
  experienceMax?: number | null;
  experienceLevel?: ExperienceLevel | null;
  educationRequired?: EducationLevel | null;
  locationText?: string | null;
  locationMode?: "on_site" | "remote" | "hybrid" | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  /** "month" (default) or "year". */
  salaryPeriod?: string | null;
  /** Quick Hire's visa answer. Absent for a job: any visa is judged on its own. */
  visaAccepted?: VisaStatus[] | "any" | null;
  postedAt?: string | null;
};

/** One piece of the reason line; the app renders each in the user's language. */
export type ReasonPart =
  | { code: "skills"; matched: number; total: number }
  | { code: "title_fits" }
  | { code: "related" }
  | { code: "salary_fits" }
  | { code: "salary_slightly_above" }
  | { code: "salary_above" }
  | { code: "less_experience" }
  | { code: "years"; years: number }
  | { code: "remote" }
  | { code: "place"; text: string }
  | { code: "visa"; visa: VisaStatus };

export type MatchResult = {
  score: number;
  /**
   * 0..1, how much the job is in the candidate's line of work (skills and
   * title), or null when there was nothing to judge it on. CV Match leaves out
   * jobs below RELEVANT_MIN rather than listing them as "closest".
   */
  relevance: number | null;
  /** English, for logs and fallbacks. */
  reason: string;
  reasonParts: ReasonPart[];
  matchedSkills: string[];
  missingSkills: string[];
  factors: Record<keyof MatchWeights, number | null>;
};

/** Which side is looking: activity means job freshness to a seeker, last-active to an employer. */
export type MatchPerspective = "seeker" | "employer";

const EDUCATION_ORDER: EducationLevel[] = ["high_school", "diploma", "bachelors", "masters", "phd"];

/** Years of experience each level stands for, when a job gives a level but no range. */
const LEVEL_YEARS: Record<ExperienceLevel, [number, number | null]> = {
  entry: [0, 2],
  mid: [2, 5],
  senior: [5, 10],
  executive: [10, null],
};

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "of", "in", "a", "an", "to", "senior", "junior", "lead", "head",
  "mid", "level", "sr", "jr", "ii", "iii", "i",
]);

export function normalizeSkill(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.]+(?=[a-z])/g, "") // node.js → nodejs
    .replace(/[^a-z0-9+#؀-ۿ]+/g, " ")
    .trim();
}

function tokens(s: string | null | undefined): string[] {
  return normalizeSkill(s ?? "").split(" ").filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

/**
 * Words every line of work uses. Left in, "Senior Manager Accountant" and "HR
 * Manager" shared "manager" and scored as the same field, which is how an HR
 * candidate's CV Match filled with finance and engineering jobs.
 */
const GENERIC_ROLE_WORDS = new Set([
  "manager", "management", "director", "officer", "chief", "executive", "specialist", "assistant",
  "coordinator", "associate", "supervisor", "consultant", "principal", "staff", "intern", "group",
  "general", "deputy", "vice", "president", "team", "leader", "partner", "professional", "expert",
  "regional", "global", "mena", "gcc", "uae", "ksa",
]);

/**
 * Acronyms and their field, so "CHRO" meets "Human Resources Director" and
 * "People & Culture Lead" meets "HR Manager".
 */
const FIELD_ALIASES: Record<string, string[]> = {
  chro: ["hr", "human", "resources", "people"],
  hr: ["human", "resources", "people"],
  hrbp: ["hr", "human", "resources", "people"],
  people: ["hr", "human", "resources"],
  talent: ["hr", "recruitment"],
  recruiter: ["recruitment", "hr", "talent"],
  recruitment: ["recruiter", "hr", "talent"],
  cfo: ["finance", "financial", "accounting"],
  accountant: ["accounting", "finance"],
  accounting: ["accountant", "finance"],
  finance: ["financial", "accounting"],
  cto: ["technology", "engineering", "software"],
  cio: ["technology", "it"],
  cmo: ["marketing"],
  coo: ["operations"],
  ux: ["design", "user", "experience"],
  ui: ["design", "interface"],
  designer: ["design"],
  developer: ["software", "engineering", "development"],
  qa: ["quality"],
  hse: ["health", "safety"],
  mep: ["mechanical", "electrical"],
};

/** Title words that say which field a role is in: generic words out, acronyms expanded. */
function fieldTokens(s: string | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const w of tokens(s)) {
    if (GENERIC_ROLE_WORDS.has(w)) continue;
    out.add(w);
    for (const alias of FIELD_ALIASES[w] ?? []) out.add(alias);
  }
  return out;
}

/** Two skills match when equal after normalising, or one is a whole-word part of the other ("react" ~ "react native"). */
function skillMatches(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 3 || b.length < 3) return false;
  const pad = (s: string) => ` ${s} `;
  return pad(a).includes(pad(b)) || pad(b).includes(pad(a));
}

function titleSimilarity(a: string | null | undefined, b: string | null | undefined): number | null {
  const ta = fieldTokens(a);
  const tb = fieldTokens(b);
  if (ta.size === 0 || tb.size === 0) return null;
  let shared = 0;
  for (const w of ta) if (tb.has(w)) shared++;
  return shared / Math.min(ta.size, tb.size);
}

function skillsFactor(c: MatchCandidate, t: MatchTarget) {
  const have = c.skills.map(normalizeSkill).filter(Boolean);
  const want = [...new Set(t.skills.map((s) => s.trim()).filter(Boolean))];
  const title = titleSimilarity(c.title, t.title);
  if (want.length === 0) {
    // No listed skills: fall back to the titles, and to a whole skill of the
    // candidate's named in the job title ("Recruitment" in "Recruitment
    // Specialist"). Single words of skills used to count, so an HR leader's
    // "Organizational Design" made every Designer job relevant.
    const jobTitle = ` ${normalizeSkill(t.title)} `;
    const named = have.some((h) => h.length >= 3 && jobTitle.includes(` ${h} `));
    const bySkills = have.length ? (named ? 1 : 0) : null;
    const best = Math.max(title ?? 0, bySkills ?? 0);
    return { value: title === null && bySkills === null ? null : best, matched: [], missing: [], title, related: best };
  }
  const matched: string[] = [];
  const missing: string[] = [];
  for (const skill of want) {
    const n = normalizeSkill(skill);
    (have.some((h) => skillMatches(h, n)) ? matched : missing).push(skill);
  }
  const share = matched.length / want.length;
  const value = title === null ? share : 0.85 * share + 0.15 * title;
  // Same line of work: a related title, or at least two of the job's skills.
  // One shared skill alone is often a generic one ("Budgeting", "Compliance")
  // that half the board asks for, so it only counts at half weight.
  const related = Math.max(title ?? 0, matched.length >= 2 ? share : share * 0.5);
  return { value, matched, missing, title, related };
}

function experienceFit(years: number | null | undefined, t: MatchTarget): number | null {
  if (years === null || years === undefined) return null;
  let min = t.experienceMin ?? null;
  let max = t.experienceMax ?? null;
  if (min === null && max === null && t.experienceLevel) [min, max] = LEVEL_YEARS[t.experienceLevel];
  if (min === null && max === null) return null;
  if (min !== null && years < min) {
    const short = min - years;
    return short <= 1 ? 0.6 : short <= 3 ? 0.3 : 0.1;
  }
  if (max !== null && years > max) return years - max <= 3 ? 0.85 : 0.65; // more experience than asked
  return 1;
}

function educationFit(have: EducationLevel | null | undefined, need: EducationLevel | null | undefined): number | null {
  if (!need) return null;
  if (!have) return null;
  const gap = EDUCATION_ORDER.indexOf(need) - EDUCATION_ORDER.indexOf(have);
  return gap <= 0 ? 1 : gap === 1 ? 0.5 : 0.2;
}

function average(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
}

function locationFit(c: MatchCandidate, t: MatchTarget): number | null {
  if (t.locationMode === "remote") return 1;
  const a = new Set(tokens(t.locationText).filter((w) => w.length >= 3));
  const b = tokens(c.location).filter((w) => w.length >= 3);
  if (a.size === 0 || b.length === 0) return null;
  return b.some((w) => a.has(w)) ? 1 : 0.25;
}

function visaFit(c: MatchCandidate, t: MatchTarget): number | null {
  const accepted = t.visaAccepted;
  if (accepted === "any") return 1;
  if (!c.visa) return null;
  if (Array.isArray(accepted)) {
    if (accepted.includes(c.visa)) return 1;
    return c.visa === "transferable" || c.visa === "own_visa" ? 0.6 : 0.1;
  }
  // A job states no visa rule: the easier to hire, the better the fit.
  return { own_visa: 1, transferable: 1, visit_visa: 0.6, needs_sponsorship: 0.5 }[c.visa];
}

function monthly(amount: number | null | undefined, period: string | null | undefined): number | null {
  if (amount === null || amount === undefined || amount <= 0) return null;
  return period === "year" ? amount / 12 : amount;
}

function salaryFit(c: MatchCandidate, t: MatchTarget): { value: number | null; note: SalaryNote } {
  const want = c.expectedSalary ?? null;
  const min = monthly(t.salaryMin, t.salaryPeriod);
  const max = monthly(t.salaryMax, t.salaryPeriod);
  if (!want || (min === null && max === null)) return { value: null, note: null };
  const cur = (c.expectedSalaryCurrency ?? "").toUpperCase();
  const jobCur = (t.salaryCurrency ?? "").toUpperCase();
  if (cur && jobCur && cur !== jobCur) return { value: null, note: null };
  const top = max ?? min!;
  if (want <= top) return { value: 1, note: "fits" };
  if (want <= top * 1.15) return { value: 0.6, note: "slightly_above" };
  return { value: 0.2, note: "above" };
}

type SalaryNote = "fits" | "slightly_above" | "above" | null;

function daysSince(iso: string | null | undefined, now: number): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : (now - t) / 864e5;
}

function activityFit(c: MatchCandidate, t: MatchTarget, side: MatchPerspective, now: number): number | null {
  if (side === "seeker") {
    const d = daysSince(t.postedAt, now);
    return d === null ? null : d <= 14 ? 1 : d <= 45 ? 0.7 : 0.4;
  }
  const d = daysSince(c.lastActiveAt, now);
  return d === null ? null : d <= 14 ? 1 : d <= 60 ? 0.6 : 0.3;
}

function weightsFrom(raw: unknown): MatchWeights {
  const w = { ...DEFAULT_WEIGHTS };
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(w) as (keyof MatchWeights)[]) {
      const v = Number((raw as Record<string, unknown>)[k]);
      if (Number.isFinite(v) && v >= 0) w[k] = v;
    }
  }
  return Object.values(w).some((v) => v > 0) ? w : { ...DEFAULT_WEIGHTS };
}

/** Accepts app_settings.match_weights as stored (any shape); bad or missing values fall back to the defaults. */
export function resolveWeights(raw: unknown): MatchWeights {
  return weightsFrom(raw);
}

export function scoreMatch(
  c: MatchCandidate,
  t: MatchTarget,
  opts: { weights?: MatchWeights; perspective: MatchPerspective; now?: number },
): MatchResult {
  const weights = opts.weights ?? DEFAULT_WEIGHTS;
  const now = opts.now ?? Date.now();

  const skills = skillsFactor(c, t);
  const exp = experienceFit(c.years, t);
  const edu = educationFit(c.educationLevel, t.educationRequired);
  const loc = locationFit(c, t);
  const visa = visaFit(c, t);
  const salary = salaryFit(c, t);

  const factors: MatchResult["factors"] = {
    skills: skills.value,
    qualifications: average([exp, edu]),
    location_visa: average([loc, visa]),
    salary: salary.value,
    activity: activityFit(c, t, opts.perspective, now),
  };

  let total = 0;
  let sum = 0;
  for (const k of Object.keys(weights) as (keyof MatchWeights)[]) {
    total += weights[k];
    sum += weights[k] * (factors[k] ?? 0.5);
  }
  // Relevance gate: salary, location and experience "fitting" mean nothing when
  // the job is a different line of work. Below half the skills (or title), the
  // total is scaled down, to 40% of it at no overlap; at half or more it is
  // untouched, so the weights still decide between relevant matches.
  const rel = factors.skills;
  const gate = rel === null || rel >= 0.5 ? 1 : 0.4 + 1.2 * rel;
  const score = total > 0 ? Math.round((sum / total) * gate * 100) : 0;

  return {
    score: Math.max(0, Math.min(100, score)),
    relevance: skills.value === null ? null : skills.related,
    ...reasonLine({ skills, exp, salary: salary.note, loc, c, t, side: opts.perspective }),
    matchedSkills: skills.matched.slice(0, 6),
    missingSkills: skills.missing.slice(0, 6),
    factors,
  };
}

const VISA_WORDS: Record<VisaStatus, string> = {
  own_visa: "own visa",
  transferable: "transferable visa",
  needs_sponsorship: "needs sponsorship",
  visit_visa: "visit visa",
};

/** "7 of 9 skills · salary fits · Dubai": always the skills part, then the two most telling others. */
function reasonLine(p: {
  skills: ReturnType<typeof skillsFactor>;
  exp: number | null;
  salary: SalaryNote;
  loc: number | null;
  c: MatchCandidate;
  t: MatchTarget;
  side: MatchPerspective;
}): { reason: string; reasonParts: ReasonPart[] } {
  const parts: ReasonPart[] = [];
  const want = p.skills.matched.length + p.skills.missing.length;
  if (want > 0) parts.push({ code: "skills", matched: p.skills.matched.length, total: want });
  else if ((p.skills.title ?? 0) >= 0.5) parts.push({ code: "title_fits" });
  else if (p.skills.value !== null) parts.push({ code: "related" });

  if (p.salary === "fits") parts.push({ code: "salary_fits" });
  else if (p.salary === "slightly_above") parts.push({ code: "salary_slightly_above" });
  else if (p.salary === "above") parts.push({ code: "salary_above" });

  // An employer who asked about visas sees the candidate's visa before anything else.
  if (p.side === "employer" && p.c.visa && Array.isArray(p.t.visaAccepted)) {
    parts.push({ code: "visa", visa: p.c.visa });
  }

  if (p.exp !== null && p.exp < 0.5) parts.push({ code: "less_experience" });
  else if (p.exp === 1 && typeof p.c.years === "number") parts.push({ code: "years", years: p.c.years });

  if (p.t.locationMode === "remote") parts.push({ code: "remote" });
  else if (p.loc === 1) {
    const place = (p.side === "seeker" ? p.t.locationText : p.c.location) ?? "";
    const city = place.split(",")[0].trim();
    if (city) parts.push({ code: "place", text: city });
  }

  const reasonParts = parts.slice(0, 3);
  return { reason: reasonParts.map(englishPart).join(" · ") || "partial match", reasonParts };
}

/** Below this relevance a job is a different line of work and is not shown as a match. */
export const RELEVANT_MIN = 0.2;

export function englishPart(r: ReasonPart): string {
  switch (r.code) {
    case "skills": return `${r.matched} of ${r.total} skills`;
    case "title_fits": return "title fits";
    case "related": return "related experience";
    case "salary_fits": return "salary fits";
    case "salary_slightly_above": return "salary a little above range";
    case "salary_above": return "salary above range";
    case "less_experience": return "less experience than asked";
    case "years": return `${r.years} yrs experience`;
    case "remote": return "remote";
    case "place": return r.text;
    case "visa": return VISA_WORDS[r.visa];
  }
}
