import { answersToIntentText, inferSeniority, matchAnswersSchema, matchIntentSchema, intentSkillSchema } from "../match-intent";

// answersToIntentText takes the schema's *parsed* (post-default) shape, where
// locationModes/seniority/skills are always arrays — build fixtures through
// the schema itself so a future default change can't silently drift the tests.
const answers = (partial: Parameters<typeof matchAnswersSchema.parse>[0]) => matchAnswersSchema.parse(partial);

describe("answersToIntentText", () => {
  it("builds a seeker sentence from role and seniority", () => {
    const text = answersToIntentText(answers({ role: "backend engineer", seniority: ["senior"] }), "seeker");
    expect(text).toBe("Senior backend engineer seeking roles.");
  });

  it("builds an employer sentence with a different verb", () => {
    const text = answersToIntentText(answers({ role: "backend engineer", seniority: ["senior"] }), "employer");
    expect(text).toBe("Hiring Senior backend engineer.");
  });

  it("falls back to a generic subject when role and seniority are both empty", () => {
    expect(answersToIntentText(answers({}), "seeker")).toBe("Professional seeking roles.");
    expect(answersToIntentText(answers({}), "employer")).toBe("Hiring a candidate.");
  });

  it("appends location and mode when present", () => {
    const text = answersToIntentText(answers({ role: "designer", locations: "Dubai", locationModes: ["remote", "hybrid"] }), "seeker");
    expect(text).toBe("designer seeking roles in Dubai (remote or hybrid).");
  });

  it("appends skills, priorities, achievements, and salary as separate sentences", () => {
    const text = answersToIntentText(
      answers({ role: "designer", skills: ["Figma", "CSS"], priorities: "async-friendly team", achievements: "led a rebrand", salaryMin: 8000 }),
      "seeker",
    );
    expect(text).toBe(
      "designer seeking roles. Key skills: Figma, CSS. Priorities: async-friendly team. Notable experience: led a rebrand. Target salary from 8000.",
    );
  });

  it("omits optional clauses entirely rather than leaving empty fragments", () => {
    const text = answersToIntentText(answers({ role: "designer" }), "seeker");
    expect(text).toBe("designer seeking roles.");
    expect(text).not.toContain("Key skills");
    expect(text).not.toContain("Priorities");
  });
});

describe("matchAnswersSchema", () => {
  it("accepts a fully empty questionnaire", () => {
    const parsed = matchAnswersSchema.parse({});
    expect(parsed.locationModes).toEqual([]);
    expect(parsed.seniority).toEqual([]);
    expect(parsed.skills).toEqual([]);
  });

  it("rejects an out-of-range salary", () => {
    expect(() => matchAnswersSchema.parse({ salaryMin: -100 })).toThrow();
  });

  it("rejects an unknown location mode", () => {
    expect(() => matchAnswersSchema.parse({ locationModes: ["on-the-moon"] })).toThrow();
  });
});

describe("matchIntentSchema", () => {
  it("requires a non-empty summary", () => {
    expect(() => matchIntentSchema.parse({ summary: "" })).toThrow();
  });

  it("defaults every array field when omitted", () => {
    const parsed = matchIntentSchema.parse({ summary: "Looking for a senior backend role." });
    expect(parsed.skills).toEqual([]);
    expect(parsed.categories).toEqual([]);
    expect(parsed.employmentTypes).toEqual([]);
  });
});

describe("intentSkillSchema", () => {
  it("defaults weight to nice when omitted", () => {
    expect(intentSkillSchema.parse({ term: "TypeScript" }).weight).toBe("nice");
  });

  it("accepts an explicit must weight", () => {
    expect(intentSkillSchema.parse({ term: "TypeScript", weight: "must" }).weight).toBe("must");
  });

  it("rejects an empty term", () => {
    expect(() => intentSkillSchema.parse({ term: "" })).toThrow();
  });
});

describe("seniority from a title", () => {
  it("reads the level a title states", () => {
    expect(inferSeniority("CHRO")).toBe("executive");
    expect(inferSeniority("Group Chief People Officer")).toBe("executive");
    expect(inferSeniority("Head of HR")).toBe("executive");
    expect(inferSeniority("Senior Product Designer")).toBe("senior");
    expect(inferSeniority("HR Manager")).toBe("senior");
    expect(inferSeniority("Junior Graphic Designer")).toBe("entry");
    expect(inferSeniority("Accountant")).toBeUndefined();
    expect(inferSeniority("HR Business Partner")).toBeUndefined();
  });

  it("does not repeat a level the role already states", () => {
    const text = answersToIntentText({ role: "CHRO", seniority: ["senior"], locationModes: [], skills: [] }, "seeker");
    expect(text.startsWith("CHRO seeking roles")).toBe(true);
  });
});
