import type { Client } from "pg";
import {
  cleanupPersonas,
  connect,
  foreignColumnValues,
  looseWritePolicies,
  makePersonas,
  probe,
  publicTables,
  sensitiveColumns,
  type Persona,
} from "./rls-probe";
import { RLS_MATRIX, SENSITIVE_EXPOSED } from "./rls-matrix";

/**
 * The row-level security matrix, discovered from the database itself.
 *
 * For every public table and four users (anon, a stranger seeker, an employer
 * from another company, an admin) it checks, inside rolled-back transactions:
 *  - they read other people's rows only where RLS_MATRIX says they may;
 *  - they can never UPDATE or DELETE other people's rows;
 *  - personal or secret columns are not readable by anyone but the owner,
 *    except the known exposures listed in SENSITIVE_EXPOSED.
 * Other tests prove the positive paths (owners can do their own work).
 */
jest.setTimeout(240_000);

let db: Client;
let personas: Persona[];

beforeAll(async () => {
  db = await connect();
  personas = await makePersonas(db);
});

afterAll(async () => {
  if (personas) await cleanupPersonas(personas);
  await db?.end();
});

test("every public table has row-level security on and an entry in the matrix", async () => {
  const tables = await publicTables(db);
  expect(tables.filter((t) => t.kind !== "r" && t.kind !== "p").map((t) => t.name)).toEqual([]); // views would need security_invoker checks
  expect(tables.filter((t) => !t.rls).map((t) => t.name)).toEqual([]);
  const names = tables.map((t) => t.name);
  expect(names.filter((n) => !(n in RLS_MATRIX))).toEqual([]); // add new tables to rls-matrix.ts
  expect(Object.keys(RLS_MATRIX).filter((n) => !names.includes(n))).toEqual([]); // and drop removed ones
});

test("no policy lets anon write, or lets a signed-in user write without a check", async () => {
  const loose = (await looseWritePolicies(db)).filter(
    (p) => p.roles.some((r) => r === "anon" || r === "public") || [p.qual, p.with_check].every((c) => c === "" || c === "true"),
  );
  expect(loose.map((p) => `${p.tablename}: ${p.policyname} (${p.cmd})`)).toEqual([]);
});

test("nobody reads, changes or deletes other people's rows beyond what the matrix allows", async () => {
  const problems: string[] = [];
  for (const { name } of await publicTables(db)) {
    const allowed = RLS_MATRIX[name]?.readers ?? [];
    for (const p of personas) {
      const r = await probe(db, name, p);
      if (r.foreignVisible > 0 && !allowed.includes(p.name)) problems.push(`${name}: ${p.name} reads ${r.foreignVisible} rows that aren't theirs`);
      if (typeof r.foreignUpdatable === "number" && r.foreignUpdatable > 0) problems.push(`${name}: ${p.name} can UPDATE ${r.foreignUpdatable} rows that aren't theirs`);
      if (typeof r.foreignDeletable === "number" && r.foreignDeletable > 0) problems.push(`${name}: ${p.name} can DELETE ${r.foreignDeletable} rows that aren't theirs`);
    }
  }
  expect(problems).toEqual([]);
});

test("personal and secret columns are readable only by their owner (known exposures listed)", async () => {
  const exposed: string[] = [];
  for (const c of await sensitiveColumns(db)) {
    for (const p of personas) {
      if ((await foreignColumnValues(db, c.table, c.column, p)) > 0) exposed.push(`${c.table}.${c.column}@${p.name}`);
    }
  }
  expect(exposed.sort()).toEqual([...SENSITIVE_EXPOSED].sort());
});
