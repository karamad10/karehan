// Run: node --test supabase/functions/_shared/match-score.test.ts (Node 22.6+ strips the types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WEIGHTS, RELEVANT_MIN, normalizeSkill, resolveWeights, scoreMatch, type MatchCandidate, type MatchTarget } from "./match-score.ts";

const NOW = Date.parse("2026-12-01T00:00:00Z");
const days = (n: number) => new Date(NOW - n * 864e5).toISOString();

const designer: MatchCandidate = {
  title: "Senior Product Designer",
  skills: ["Figma", "Design Systems", "Prototyping", "User Research", "UI Design", "Mobile Design"],
  years: 8,
  educationLevel: "bachelors",
  location: "Dubai, UAE",
  visa: "transferable",
  expectedSalary: 28000,
  expectedSalaryCurrency: "AED",
  lastActiveAt: days(3),
};

const designJob: MatchTarget = {
  title: "Senior Product Designer",
  skills: ["Figma", "Design Systems", "Prototyping", "User Research"],
  experienceMin: 5,
  experienceMax: 10,
  educationRequired: "bachelors",
  locationText: "Dubai, UAE",
  locationMode: "hybrid",
  salaryMin: 24000,
  salaryMax: 32000,
  salaryCurrency: "AED",
  postedAt: days(5),
};

test("a strong fit scores high, with every skill matched and a reason line", () => {
  const r = scoreMatch(designer, designJob, { perspective: "seeker", now: NOW });
  assert.ok(r.score >= 90, `score ${r.score}`);
  assert.deepEqual(r.matchedSkills, ["Figma", "Design Systems", "Prototyping", "User Research"]);
  assert.deepEqual(r.missingSkills, []);
  assert.equal(r.reason, "4 of 4 skills · salary fits · 8 yrs experience");
  assert.deepEqual(r.reasonParts[0], { code: "skills", matched: 4, total: 4 });
});

test("an unrelated job scores low", () => {
  const nurse: MatchTarget = { ...designJob, title: "ICU Nurse", skills: ["Patient Care", "ICU", "BLS"], educationRequired: "bachelors" };
  const r = scoreMatch(designer, nurse, { perspective: "seeker", now: NOW });
  assert.ok(r.score < 50, `score ${r.score}`);
  assert.equal(r.reasonParts[0]?.code, "skills");
  assert.deepEqual(r.missingSkills, ["Patient Care", "ICU", "BLS"]);
});

test("salary above the range lowers the score and says so", () => {
  const cheap: MatchTarget = { ...designJob, salaryMin: 10000, salaryMax: 15000 };
  const fit = scoreMatch(designer, designJob, { perspective: "seeker", now: NOW });
  const over = scoreMatch(designer, cheap, { perspective: "seeker", now: NOW });
  assert.ok(over.score < fit.score);
  assert.ok(over.reason.includes("salary above range"));
});

test("a yearly salary is compared per month", () => {
  const yearly: MatchTarget = { ...designJob, salaryMin: 288000, salaryMax: 384000, salaryPeriod: "year" };
  assert.equal(scoreMatch(designer, yearly, { perspective: "seeker", now: NOW }).factors.salary, 1);
});

test("different currencies are not compared", () => {
  const sar: MatchTarget = { ...designJob, salaryCurrency: "SAR" };
  assert.equal(scoreMatch(designer, sar, { perspective: "seeker", now: NOW }).factors.salary, null);
});

test("missing profile data costs half marks, not zero", () => {
  const bare: MatchCandidate = { title: "Product Designer", skills: ["Figma", "Design Systems", "Prototyping", "User Research"] };
  const r = scoreMatch(bare, designJob, { perspective: "seeker", now: NOW });
  assert.equal(r.factors.salary, null);
  assert.equal(r.factors.qualifications, null);
  assert.ok(r.score >= 60 && r.score < 90, `score ${r.score}`);
});

test("too little experience is penalised and named", () => {
  const junior: MatchCandidate = { ...designer, years: 1 };
  const r = scoreMatch(junior, designJob, { perspective: "seeker", now: NOW });
  assert.ok((r.factors.qualifications ?? 1) < 0.6, "experience 0.1 averaged with education 1");
  assert.ok(r.reason.includes("less experience than asked"));
});

test("a level without a range maps to years", () => {
  const byLevel: MatchTarget = { ...designJob, experienceMin: null, experienceMax: null, experienceLevel: "entry" };
  const r = scoreMatch(designer, byLevel, { perspective: "employer", now: NOW });
  assert.ok((r.factors.qualifications ?? 0) < 1, "8 years is more than an entry role asks");
});

test("Quick Hire's visa answer is applied and shown to the employer", () => {
  const brief: MatchTarget = { ...designJob, visaAccepted: ["own_visa"] };
  const sponsored: MatchCandidate = { ...designer, visa: "needs_sponsorship" };
  const own = scoreMatch({ ...designer, visa: "own_visa" }, brief, { perspective: "employer", now: NOW });
  const needs = scoreMatch(sponsored, brief, { perspective: "employer", now: NOW });
  assert.ok(own.score > needs.score);
  assert.ok(own.reasonParts.some((p) => p.code === "visa"));
  assert.equal(scoreMatch(sponsored, { ...brief, visaAccepted: "any" }, { perspective: "employer", now: NOW }).factors.location_visa, 1);
});

test("remote jobs fit any location", () => {
  const remote: MatchTarget = { ...designJob, locationText: "Riyadh", locationMode: "remote" };
  const r = scoreMatch(designer, remote, { perspective: "seeker", now: NOW });
  assert.ok(r.reason.includes("remote") || r.reasonParts.length === 3);
  assert.equal(scoreMatch({ ...designer, visa: null }, remote, { perspective: "seeker", now: NOW }).factors.location_visa, 1);
});

test("no listed skills falls back to the title", () => {
  const untagged: MatchTarget = { ...designJob, skills: [] };
  const r = scoreMatch(designer, untagged, { perspective: "seeker", now: NOW });
  assert.equal(r.reasonParts[0]?.code, "title_fits");
  assert.ok(r.score >= 80, `score ${r.score}`);
});

test("activity: fresh jobs for seekers, recently active candidates for employers", () => {
  const stale: MatchTarget = { ...designJob, postedAt: days(90) };
  assert.equal(scoreMatch(designer, stale, { perspective: "seeker", now: NOW }).factors.activity, 0.4);
  const idle: MatchCandidate = { ...designer, lastActiveAt: days(200) };
  assert.equal(scoreMatch(idle, designJob, { perspective: "employer", now: NOW }).factors.activity, 0.3);
});

test("skills match loosely but not by accident", () => {
  assert.equal(normalizeSkill("Node.js"), "nodejs");
  const r = scoreMatch({ ...designer, skills: ["React Native"] }, { ...designJob, skills: ["React", "Java"] }, { perspective: "seeker", now: NOW });
  assert.deepEqual(r.matchedSkills, ["React"]);
  assert.deepEqual(r.missingSkills, ["Java"]);
  const js = scoreMatch({ ...designer, skills: ["JavaScript"] }, { ...designJob, skills: ["Java"] }, { perspective: "seeker", now: NOW });
  assert.deepEqual(js.matchedSkills, [], "Java is not JavaScript");
});

test("weights come from settings, with bad values falling back", () => {
  assert.deepEqual(resolveWeights(null), DEFAULT_WEIGHTS);
  assert.deepEqual(resolveWeights({ skills: "x", salary: -5 }), DEFAULT_WEIGHTS);
  assert.deepEqual(resolveWeights({ skills: 0, qualifications: 0, location_visa: 0, salary: 0, activity: 0 }), DEFAULT_WEIGHTS);
  const skillsOnly = resolveWeights({ skills: 100, qualifications: 0, location_visa: 0, salary: 0, activity: 0 });
  const r = scoreMatch(designer, designJob, { perspective: "seeker", now: NOW, weights: skillsOnly });
  assert.equal(r.score, Math.round((r.factors.skills ?? 0) * 100));
});

test("scores stay within 0–100", () => {
  const r = scoreMatch({ skills: [] }, { title: "", skills: [] }, { perspective: "seeker", now: NOW });
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.equal(r.reason, "partial match");
});

// The tester's case: an HR leader's CV Match listed accountant and engineer
// roles because "manager" was shared and CHRO met no HR title.
const hrLeader: MatchCandidate = {
  title: "CHRO",
  skills: ["HR Transformation", "Talent Acquisition", "Succession Planning", "Total Rewards", "Budgeting", "Compliance"],
  years: 21,
  educationLevel: "masters",
  location: "Dubai",
  visa: null,
  expectedSalary: null,
  lastActiveAt: days(1),
};

test("an HR leader is relevant to an HR role, by title alone", () => {
  const hrJob: MatchTarget = { ...designJob, title: "Human Resources Director (MENA)", skills: [] };
  const r = scoreMatch(hrLeader, hrJob, { perspective: "seeker", now: NOW });
  assert.ok((r.relevance ?? 0) >= RELEVANT_MIN, `relevance ${r.relevance}`);
});

test("a shared 'manager' does not make an accountant job relevant to an HR manager", () => {
  const accountant: MatchTarget = { ...designJob, title: "Senior Manager Accountant", skills: ["IFRS", "Financial Reporting", "Budgeting", "Audit", "SAP"] };
  const engineer: MatchTarget = { ...designJob, title: "Chief Engineer", skills: [] };
  const hrManager = { ...hrLeader, title: "HR Manager" };
  for (const job of [accountant, engineer]) {
    const r = scoreMatch(hrManager, job, { perspective: "seeker", now: NOW });
    assert.ok((r.relevance ?? 0) < RELEVANT_MIN, `${job.title} relevance ${r.relevance}`);
  }
});
