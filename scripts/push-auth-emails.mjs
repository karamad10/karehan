// Sends the sign-in email templates in supabase/templates to production, with
// the subjects from supabase/config.toml. Touches nothing else in the project's
// settings (unlike `supabase config push`, which replaces all of them).
//
//   SUPABASE_ACCESS_TOKEN=… node scripts/push-auth-emails.mjs           show what differs
//   SUPABASE_ACCESS_TOKEN=… node scripts/push-auth-emails.mjs --apply   send it
import { readFileSync } from "node:fs";

const PROJECT = "mosozzwqubqrbarrpijn";
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) throw new Error("Set SUPABASE_ACCESS_TOKEN.");

const root = new URL("../", import.meta.url);
const config = readFileSync(new URL("supabase/config.toml", root), "utf8");
const wanted = {};
for (const [, name, subject, path] of config.matchAll(
  /^\[auth\.email\.template\.(\w+)\]\nsubject = "([^"]+)"\ncontent_path = "\.\/([^"]+)"/gm,
)) {
  wanted[`mailer_subjects_${name}`] = subject;
  wanted[`mailer_templates_${name}_content`] = readFileSync(new URL(path, root), "utf8");
}

const url = `https://api.supabase.com/v1/projects/${PROJECT}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
async function live() {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Reading the settings failed: ${res.status}`);
  return res.json();
}

const before = await live();
const changed = Object.keys(wanted).filter((k) => before[k] !== wanted[k]);
console.log(changed.length ? `Different in production:\n  ${changed.join("\n  ")}` : "Production already matches.");

if (changed.length && process.argv.includes("--apply")) {
  const res = await fetch(url, {
    method: "PATCH",
    headers,
    body: JSON.stringify(Object.fromEntries(changed.map((k) => [k, wanted[k]]))),
  });
  if (!res.ok) throw new Error(`Saving failed: ${res.status} ${await res.text()}`);
  const after = await live();
  const left = changed.filter((k) => after[k] !== wanted[k]);
  if (left.length) throw new Error(`Not saved: ${left.join(", ")}`);
  console.log("Saved and checked.");
}
