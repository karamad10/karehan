import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser, baseJob, rnd } from "./helpers";
import { DB_URL } from "./rls-probe";

/** B8: the SQL made from the keep/remove sheet, run against a real database. */
const service = createClient(URL, SERVICE, wsOpts);
const D = "Your decision (Keep / Remove / Edit)";
let db: Client;
beforeAll(async () => { db = new Client({ connectionString: DB_URL }); await db.connect(); });
afterAll(async () => { await db.end(); });

function sql(mode: string, sheet: unknown) {
  const file = join(mkdtempSync(join(tmpdir(), "cleanup-")), "sheet.json");
  writeFileSync(file, JSON.stringify(sheet));
  return execFileSync("node", [join(__dirname, "../../tools/launch-cleanup/plan.mjs"), file, mode], { encoding: "utf8" });
}

async function employer() {
  const e = await makeUser("employer");
  const name = `Clean ${rnd()}`;
  await service.from("profiles").update({ full_name: `${name} Team` }).eq("id", e.id);
  await service.from("employer_profiles").update({ company_name: name }).eq("profile_id", e.id);
  const { data: job, error } = await service.from("jobs").insert(baseJob(e.id, { title: "Site Engineer" })).select("id, created_at").single();
  if (error) throw new Error(error.message);
  const { data: p } = await service.from("profiles").select("created_at").eq("id", e.id).single();
  const day = (iso: string) => new Date(iso).toISOString().slice(0, 10);
  const row = { Company: name, "Account type": "Seeded sample", "Your note": "" };
  return {
    id: e.id,
    jobId: job!.id as string,
    company: (decision: string) => ({ ...row, "Account name": `${name} Team`, Joined: day(p!.created_at), [D]: decision }),
    job: (decision: string) => ({ ...row, "Job title": "Site Engineer", "Posted by": `${name} Team`, Created: day(job!.created_at), [D]: decision })
  };
}

async function state(e: { id: string; jobId: string }) {
  const { data: job } = await service.from("jobs").select("status, hidden_by_admin").eq("id", e.jobId).single();
  const { data: profile } = await service.from("profiles").select("is_test_data").eq("id", e.id).single();
  return { ...job, ...profile };
}

it("removes what is marked, keeps the rest, and changes nothing when a row doesn't match", async () => {
  const [gone, jobGone, kept] = [await employer(), await employer(), await employer()];
  const sheet = {
    companies: [gone.company("Remove"), jobGone.company("Keep"), kept.company("Keep")],
    jobs: [gone.job(""), jobGone.job("Remove"), kept.job("Keep")]
  };
  const untouched = { status: "active", hidden_by_admin: false, is_test_data: false };

  const { rows } = await db.query(sql("--preview-sql", sheet));
  expect(rows.map((r) => [r.kind, Number(r.matches), Number(r.jobs)])).toEqual([["company", 1, 1], ["job", 1, 1]]);
  expect(await state(gone)).toEqual(untouched);

  const wrong = { ...sheet, jobs: [{ ...jobGone.job("Remove"), "Job title": "Renamed since" }] };
  await expect(db.query(sql("--apply-sql", wrong))).rejects.toThrow(/Nothing changed.*Renamed since/);
  await db.query("rollback");
  expect(await state(gone)).toEqual(untouched);

  await db.query(sql("--apply-sql", sheet));
  expect(await state(gone)).toEqual({ status: "closed", hidden_by_admin: true, is_test_data: true });
  expect(await state(jobGone)).toEqual({ status: "closed", hidden_by_admin: true, is_test_data: false });
  expect(await state(kept)).toEqual(untouched);
});
