#!/usr/bin/env node
// Launch clean-up (B8): turns Sherehan's keep/remove sheet into SQL.
//
//   node tools/launch-cleanup/plan.mjs sheet.xlsx                 what would happen (nothing changes)
//   node tools/launch-cleanup/plan.mjs sheet.xlsx --preview-sql   read-only query: how each row matches the database
//   node tools/launch-cleanup/plan.mjs sheet.xlsx --apply-sql     the change itself, in one transaction
//
// Run the SQL with: npx -y supabase@2 db query --linked --file <file>
//
// Remove never deletes. A removed job is hidden and closed, so someone who
// applied sees a closed job instead of losing their application. A removed
// company also has its account marked as test data, which keeps it off the
// website and out of e-mails. (The admin's "Test data" page can delete marked
// accounts later; that also deletes the applications to their jobs.)
//
// It stops instead of guessing: an unknown word in the decision column, a demo
// account marked Remove (the app-store reviewers use it), a job marked Keep
// under a removed company, or a row that doesn't match exactly one record.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const REASON = "Pre-launch clean-up (B8): marked Remove in the company and job review";

const unescapeXml = (s) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Text of a cell or shared string; rich text comes in several <t> runs. */
const textOf = (xml) => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unescapeXml(m[1])).join("");

/** One worksheet's XML as rows of { header: value }. */
export function parseSheet(xml, shared) {
  const rows = [];
  for (const [, body] of xml.matchAll(/<row\b[^>]*?(?<!\/)>([\s\S]*?)<\/row>/g)) {
    const cells = {};
    for (const [, attrs, inner = ""] of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const column = /\br="([A-Z]+)\d+"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const raw = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "";
      cells[column] = (type === "s" ? shared[Number(raw)] ?? "" : type === "inlineStr" ? textOf(inner) : unescapeXml(raw)).trim();
    }
    rows.push(cells);
  }
  const [header, ...data] = rows;
  return data
    .map((cells) => Object.fromEntries(Object.entries(header ?? {}).map(([column, name]) => [name, cells[column] ?? ""])))
    .filter((row) => Object.values(row).some(Boolean));
}

/** The Companies and Jobs sheets of the .xlsx (or the same shape as .json, for tests). */
export function readSheet(file) {
  if (file.endsWith(".json")) return JSON.parse(readFileSync(file, "utf8"));
  const part = (name) => execFileSync("unzip", ["-p", file, name], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
  const attr = (tag, name) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1];
  let shared = [];
  try {
    shared = [...part("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  } catch {
    // No shared strings: every cell carries its own text.
  }
  const targets = Object.fromEntries(
    [...part("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map(([tag]) => [attr(tag, "Id"), attr(tag, "Target")])
  );
  const sheet = (name) => {
    const tag = [...part("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)].map(([t]) => t).find((t) => attr(t, "name") === name);
    if (!tag) throw new Error(`The file has no "${name}" sheet.`);
    const target = targets[attr(tag, "r:id")];
    return parseSheet(part(target.startsWith("/") ? target.slice(1) : `xl/${target}`), shared);
  };
  return { companies: sheet("Companies"), jobs: sheet("Jobs") };
}

function decision(row) {
  const key = Object.keys(row).find((name) => name.startsWith("Your decision"));
  if (!key) throw new Error('No "Your decision" column found.');
  const word = row[key].toLowerCase();
  if (!["", "keep", "remove", "edit"].includes(word)) throw new Error(`Unknown decision "${row[key]}": use Keep, Remove or Edit.`);
  return word;
}

/** The sheet's stand-in for an account that never filled in a company name. */
const companyName = (name) => (name === "(no company name)" ? "" : name);
const isDemo = (row) => row["Account type"].startsWith("Demo");
const companyOf = (row) => `${row.Company} (${row["Posted by"] ?? row["Account name"]})`;

/** What to remove, what needs a person, and what was left blank. Throws on anything contradictory. */
export function makePlan({ companies, jobs }) {
  const plan = { companies: [], jobs: [], edits: [], undecided: [] };
  const removed = new Set();
  const problems = [];
  const sort = (kind, row, label) => {
    const word = decision(row);
    if (word === "edit") plan.edits.push(`${kind}: ${label}${row["Your note"] ? `: ${row["Your note"]}` : ""}`);
    if (word === "") plan.undecided.push(`${kind}: ${label}`);
    if (word === "remove" && isDemo(row)) {
      problems.push(`${label} is the app-store reviewers' demo account: it can't be removed here.`);
      return false;
    }
    return word === "remove";
  };

  for (const row of companies) {
    if (!sort("Company", row, companyOf(row))) continue;
    removed.add(companyOf(row));
    plan.companies.push({ company: companyName(row.Company), account: row["Account name"], joined: row.Joined });
  }
  for (const row of jobs) {
    const label = `${row["Job title"]}, ${companyOf(row)}`;
    const underRemoved = removed.has(companyOf(row));
    if (underRemoved && ["keep", "edit"].includes(decision(row))) {
      problems.push(`${label} is marked ${decision(row)}, but its company is marked Remove.`);
    } else if (sort("Job", row, label) && !underRemoved) {
      plan.jobs.push({ company: companyName(row.Company), account: row["Posted by"], title: row["Job title"], created: row.Created });
    }
  }
  // A blank job under a removed company goes with the company, so it isn't undecided.
  plan.undecided = plan.undecided.filter((line) => !(line.startsWith("Job: ") && [...removed].some((c) => line.endsWith(`, ${c}`))));
  if (problems.length) throw new Error(`The sheet needs a second look:\n  ${problems.join("\n  ")}`);
  return plan;
}

const lit = (value) => `'${String(value).replace(/'/g, "''")}'`;
const values = (rows, keys) =>
  rows.length
    ? `select * from (values ${rows.map((row) => `(${keys.map((k) => lit(row[k])).join(", ")})`).join(",\n    ")}) v(${keys.join(", ")})`
    : `select ${keys.map((k) => `null::text as ${k}`).join(", ")} where false`;

const COMPANY_MATCH = `
  select w.company, w.account, p.id
  from wanted_companies w
  left join (public.employer_profiles ep join public.profiles p on p.id = ep.profile_id and not p.is_demo and p.role <> 'admin')
    on coalesce(ep.company_name, '') = w.company and coalesce(p.full_name, '') = w.account
   and to_char(p.created_at at time zone 'utc', 'YYYY-MM-DD') = w.joined`;
const JOB_MATCH = `
  select w.company, w.title, j.id
  from wanted_jobs w
  left join (public.jobs j join public.employer_profiles ep on ep.profile_id = j.employer_id
             join public.profiles p on p.id = j.employer_id and not p.is_demo)
    on coalesce(ep.company_name, '') = w.company and coalesce(p.full_name, '') = w.account and j.title = w.title
   and to_char(j.created_at at time zone 'utc', 'YYYY-MM-DD') = w.created`;

const wanted = (plan) => ({
  companies: values(plan.companies, ["company", "account", "joined"]),
  jobs: values(plan.jobs, ["company", "account", "title", "created"])
});

/** Read-only: one line per row to remove, with how many records it matches (1 is right). */
export function previewSql(plan) {
  const w = wanted(plan);
  return `with wanted_companies as (${w.companies}),
wanted_jobs as (${w.jobs}),
c as (${COMPANY_MATCH}),
j as (${JOB_MATCH})
select 'company' as kind, c.company as name, count(c.id) as matches,
  (select count(*) from public.jobs x where x.employer_id = any(array_agg(c.id))) as jobs,
  (select count(*) from public.applications a join public.jobs x on x.id = a.job_id where x.employer_id = any(array_agg(c.id))) as applications
from c group by c.company, c.account
union all
select 'job', j.title || ', ' || j.company, count(j.id), count(j.id),
  (select count(*) from public.applications a where a.job_id = any(array_agg(j.id)))
from j group by j.company, j.title
order by 1, 2;
`;
}

export function applySql(plan) {
  const w = wanted(plan);
  return `begin;
create temp table wanted_companies on commit drop as ${w.companies};
create temp table wanted_jobs on commit drop as ${w.jobs};
create temp table match_companies on commit drop as ${COMPANY_MATCH};
create temp table match_jobs on commit drop as ${JOB_MATCH};

do $$
declare v_bad text;
begin
  select string_agg(name || ' (' || n || ' matches)', '; ') into v_bad from (
    select company as name, count(id) as n from match_companies group by company, account having count(id) <> 1
    union all
    select title || ', ' || company, count(id) from match_jobs group by company, title having count(id) <> 1
  ) x;
  if v_bad is not null then
    raise exception 'Nothing changed. These rows do not match exactly one record: %', v_bad;
  end if;
end $$;

-- Only the admin site's role may hide a job; for any other role the database ignores it.
grant select on match_companies, match_jobs to service_role;
set local role service_role;

update public.jobs set status = 'closed', hidden_by_admin = true, moderation_reason = coalesce(moderation_reason, ${lit(REASON)})
where (id in (select id from match_jobs) or employer_id in (select id from match_companies))
  and (status <> 'closed' or not hidden_by_admin);

update public.profiles set is_test_data = true, test_data_expires_at = null, test_data_label = 'launch clean-up (B8)'
where id in (select id from match_companies);

reset role;

do $$
begin
  if exists (
    select 1 from public.jobs
    where (id in (select id from match_jobs) or employer_id in (select id from match_companies))
      and (status <> 'closed' or not hidden_by_admin)
  ) or exists (
    select 1 from public.profiles where id in (select id from match_companies) and not is_test_data
  ) then
    raise exception 'Nothing changed: the database refused part of the change.';
  end if;
end $$;
commit;
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, mode] = process.argv.slice(2);
  try {
    if (!file) throw new Error("Usage: node tools/launch-cleanup/plan.mjs <sheet.xlsx> [--preview-sql | --apply-sql]");
    if (mode && !["--preview-sql", "--apply-sql"].includes(mode)) throw new Error(`Unknown option ${mode}`);
    const plan = makePlan(readSheet(file));
    if (mode) {
      if (!plan.companies.length && !plan.jobs.length) throw new Error("Nothing is marked Remove.");
      process.stdout.write(mode === "--apply-sql" ? applySql(plan) : previewSql(plan));
    } else {
      const list = (title, lines) => console.log(`${title}: ${lines.length}${lines.map((l) => `\n  ${l}`).join("")}\n`);
      list("Companies to remove, with all their jobs", plan.companies.map((c) => `${c.company} (${c.account})`));
      list("Other jobs to remove", plan.jobs.map((j) => `${j.title}, ${j.company}`));
      list("To edit by hand", plan.edits);
      list("No decision yet (left alone)", plan.undecided);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
