import assert from "node:assert/strict";
import { test } from "node:test";
import { applySql, makePlan, parseSheet, previewSql } from "./plan.mjs";

const D = "Your decision (Keep / Remove / Edit)";
const company = (name, decision = "", type = "Seeded sample") => ({
  Company: name, "Account name": `${name} Team`, "Account type": type, Joined: "2026-10-21", [D]: decision, "Your note": ""
});
const job = (name, title, decision = "", type = "Seeded sample") => ({
  Company: name, "Job title": title, "Posted by": `${name} Team`, "Account type": type, Created: "2026-10-21", [D]: decision, "Your note": "new title"
});

test("reads shared, inline, rich and empty cells by their header", () => {
  const xml = `<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Your note</t></is></c></row>
    <row r="2"><c r="A2" t="inlineStr"><is><r><t>A &amp; </t></r><r><t xml:space="preserve">B</t></r></is></c><c r="B2"/><c r="C2" t="s"><v>1</v></c></row>
    <row r="3"/><row r="4"><c r="A4"/></row></sheetData>`;
  assert.deepEqual(parseSheet(xml, ["Company", "شركة"]), [{ Company: "A & B", "Your note": "شركة" }]);
});

test("a removed company takes its jobs along; blanks and edits are only listed", () => {
  const plan = makePlan({
    companies: [company("A", "Remove"), company("B", "keep"), company("C")],
    jobs: [job("A", "one"), job("A", "two", "Remove"), job("B", "three", "Remove"), job("B", "four", "Edit"), job("C", "five")]
  });
  assert.deepEqual(plan.companies.map((c) => c.company), ["A"]);
  assert.deepEqual(plan.jobs.map((j) => j.title), ["three"]);
  assert.deepEqual(plan.edits, ["Job: four, B (B Team): new title"]);
  assert.deepEqual(plan.undecided, ["Company: C (C Team)", "Job: five, C (C Team)"]);
});

test("stops on contradictions, demo accounts and unknown words", () => {
  assert.throws(() => makePlan({ companies: [company("A", "Remove")], jobs: [job("A", "one", "Keep")] }), /company is marked Remove/);
  assert.throws(() => makePlan({ companies: [company("Rasm", "Remove", "Demo (app-store reviewers)")], jobs: [] }), /reviewers/);
  assert.throws(() => makePlan({ companies: [company("A", "maybe")], jobs: [] }), /Unknown decision/);
});

test("quotes in names are escaped, and the preview only reads", () => {
  const plan = makePlan({ companies: [company("O'Neil", "Remove")], jobs: [] });
  assert.match(applySql(plan), /'O''Neil'/);
  assert.doesNotMatch(previewSql(plan), /\b(update|delete|insert|create|drop)\b/i);
  assert.doesNotMatch(applySql(plan), /\bdelete\b/i);
});
