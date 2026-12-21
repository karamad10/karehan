#!/usr/bin/env node
/**
 * Coverage guard (launch-readiness PR 8).
 *
 * Every app screen, admin page, edge function and public table must have an
 * entry in docs/launch-readiness/flow-inventory.yml, and every test file an
 * entry names must exist. An entry may instead say `pending: <reason>`; those
 * are allowed but counted and printed, so the gap stays visible.
 *
 *   node scripts/coverage-guard.mjs            check (CI)
 *   node scripts/coverage-guard.mjs --list     print what is found, for writing entries
 *   node scripts/coverage-guard.mjs --tables-from-db   also read tables from the local database
 *
 * Tables are read from supabase/tests/rls-matrix.ts (RLS_MATRIX), which the
 * database tests already force to match the real schema exactly.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const INVENTORY = "docs/launch-readiness/flow-inventory.yml";

function walk(dir, keep) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "__tests__" || name === "node_modules") continue;
      out.push(...walk(p, keep));
    } else if (keep(p)) out.push(p);
  }
  return out;
}

export function surfaces() {
  const mobileDir = join(root, "apps/mobile/app");
  const mobile = walk(mobileDir, (p) => p.endsWith(".tsx") && !p.endsWith("_layout.tsx"))
    .map((p) => relative(mobileDir, p).replace(/\.tsx$/, ""))
    .sort();
  const adminDir = join(root, "apps/admin/app");
  const admin = walk(adminDir, (p) => /\/(page|route)\.tsx?$/.test(p))
    .map((p) => "/" + relative(adminDir, dirname(p)).split("/").filter((s) => !/^\(.*\)$/.test(s)).join("/"))
    .map((r) => (r === "/" ? "/" : r.replace(/\/$/, "")))
    .sort();
  const fnDir = join(root, "supabase/functions");
  const functions = readdirSync(fnDir)
    .filter((n) => !n.startsWith("_") && !n.startsWith(".") && existsSync(join(fnDir, n, "index.ts")))
    .sort();
  const matrix = readFileSync(join(root, "supabase/tests/rls-matrix.ts"), "utf8");
  const body = matrix.slice(matrix.indexOf("RLS_MATRIX"));
  const tables = [...new Set([...body.matchAll(/^\s{2}([a-z_][a-z0-9_]*):/gm)].map((m) => m[1]))].sort();
  return { mobile_screens: mobile, admin_pages: [...new Set(admin)], edge_functions: functions, tables };
}

/** The inventory's small YAML shape: section → "key" → list of paths, or pending: reason. */
export function parseInventory(text) {
  const inv = {};
  let section, key;
  text.split("\n").forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, "");
    if (!line.trim() || line.trimStart().startsWith("#")) return;
    let m;
    if ((m = line.match(/^([a-z_]+):\s*$/))) {
      section = m[1];
      inv[section] = {};
    } else if ((m = line.match(/^ {2}"?([^"]+?)"?:\s*$/)) && section) {
      key = m[1];
      inv[section][key] = { tests: [] };
    } else if ((m = line.match(/^ {4}- (.+)$/)) && key) {
      inv[section][key].tests.push(m[1].trim());
    } else if ((m = line.match(/^ {4}pending: (.+)$/)) && key) {
      inv[section][key].pending = m[1].trim();
    } else {
      throw new Error(`${INVENTORY}:${i + 1}: can't read "${raw}"`);
    }
  });
  return inv;
}

export function check(found, inv) {
  const problems = [];
  const pending = [];
  for (const [section, names] of Object.entries(found)) {
    const entries = inv[section] ?? {};
    for (const name of names) {
      const e = entries[name];
      if (!e) {
        problems.push(`${section}: "${name}" has no entry`);
        continue;
      }
      if (e.tests.length === 0 && !e.pending) problems.push(`${section}: "${name}" lists no tests and no pending reason`);
      for (const t of e.tests) if (!existsSync(join(root, t))) problems.push(`${section}: "${name}" names ${t}, which doesn't exist`);
      if (e.pending) pending.push(`${section}: ${name} (${e.pending})`);
    }
    for (const name of Object.keys(entries)) if (!names.includes(name)) problems.push(`${section}: "${name}" is listed but no longer exists; remove it`);
  }
  return { problems, pending };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = surfaces();
  if (process.argv.includes("--list")) {
    console.log(JSON.stringify(found, null, 2));
    process.exit(0);
  }
  const { problems, pending } = check(found, parseInventory(readFileSync(join(root, INVENTORY), "utf8")));
  const total = Object.values(found).reduce((n, l) => n + l.length, 0);
  console.log(`Coverage guard: ${total} screens, pages, functions and tables; ${total - pending.length} with tests, ${pending.length} pending.`);
  if (pending.length) console.log("Pending:\n  " + pending.join("\n  "));
  if (problems.length) {
    console.error("\nProblems:\n  " + problems.join("\n  "));
    process.exit(1);
  }
}
