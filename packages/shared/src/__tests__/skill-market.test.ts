import { computeSkillMarket, scarcestSkills } from "../skill-market";

const jobs = [
  ["React", "TypeScript", "CSS"],
  ["react", "Node.js"],
  ["React", "TypeScript"],
  ["SAP"],
];

it("ranks skills by how many records ask for them", () => {
  const m = computeSkillMarket({ demand: jobs, supply: [] });
  expect(m.rows.map((r) => r.skill)).toEqual(["React", "TypeScript", "CSS", "Node.js", "SAP"]);
  expect(m.rows[0]!.demandCount).toBe(3);
  expect(m.rows[0]!.demandShare).toBeCloseTo(0.75);
  expect(m.demandSample).toBe(4);
});

it("treats casing and stray whitespace as the same skill, and shows the commonest form", () => {
  const m = computeSkillMarket({ demand: [["React"], ["  react "], ["REACT"], ["React"]], supply: [] });
  expect(m.rows).toHaveLength(1);
  expect(m.rows[0]!.demandCount).toBe(4);
  expect(m.rows[0]!.skill).toBe("React");
});

it("counts one vote per record, so a duplicated tag cannot inflate a ranking", () => {
  const m = computeSkillMarket({ demand: [["React", "react", "REACT"], ["Vue"]], supply: [] });
  expect(m.rows[0]).toMatchObject({ skill: "React", demandCount: 1 });
});

it("marks what the supply side covers, and what it does not", () => {
  const m = computeSkillMarket({ demand: jobs, supply: [["react", "CSS"]], topCount: 3 });
  expect(m.top.map((r) => [r.skill, r.covered])).toEqual([
    ["React", true],
    ["TypeScript", false],
    ["CSS", true],
  ]);
  expect(m.coveredTop).toBe(2);
  expect(m.gaps.map((r) => r.skill)).toEqual(["TypeScript"]);
});

it("weights coverage by demand, so covering what most roles want counts for more", () => {
  // React (3 asks) covered, everything else (1 + 2 + 1 + 1 = 5 asks) not.
  const reactOnly = computeSkillMarket({ demand: jobs, supply: [["React"]] });
  // SAP (1 ask) covered only.
  const sapOnly = computeSkillMarket({ demand: jobs, supply: [["SAP"]] });
  expect(reactOnly.coverage).toBeGreaterThan(sapOnly.coverage);
  expect(reactOnly.coverage).toBeCloseTo(3 / 8);
  expect(sapOnly.coverage).toBeCloseTo(1 / 8);
});

it("reports supply per unit of demand", () => {
  const m = computeSkillMarket({
    demand: [["SAP"], ["SAP"], ["Excel"]],
    supply: [["Excel"], ["Excel"], ["Excel"], ["SAP"]],
  });
  const sap = m.rows.find((r) => r.skill === "SAP")!;
  const excel = m.rows.find((r) => r.skill === "Excel")!;
  expect(sap.ratio).toBeCloseTo(0.5); // 1 candidate, 2 roles — scarce
  expect(excel.ratio).toBeCloseTo(3); // 3 candidates, 1 role — plentiful
  expect(scarcestSkills(m, 1).map((r) => r.skill)).toEqual(["SAP"]);
});

it("reports no scarcity when no supply was sampled, rather than calling everything scarce", () => {
  const m = computeSkillMarket({ demand: jobs, supply: [] });
  expect(m.rows.every((r) => r.ratio === null)).toBe(true);
  expect(scarcestSkills(m)).toEqual([]);
});

it("survives empty, blank and malformed input", () => {
  const m = computeSkillMarket({ demand: [null, undefined, [], ["  ", ""]], supply: [null] });
  expect(m.rows).toEqual([]);
  expect(m.top).toEqual([]);
  expect(m.gaps).toEqual([]);
  expect(m.coverage).toBe(0);
  expect(m.demandSample).toBe(4);
});

it("orders ties alphabetically so the list does not reshuffle between refetches", () => {
  const a = computeSkillMarket({ demand: [["Zeta", "Alpha"]], supply: [] });
  const b = computeSkillMarket({ demand: [["Alpha", "Zeta"]], supply: [] });
  expect(a.rows.map((r) => r.skill)).toEqual(["Alpha", "Zeta"]);
  expect(b.rows.map((r) => r.skill)).toEqual(a.rows.map((r) => r.skill));
});
