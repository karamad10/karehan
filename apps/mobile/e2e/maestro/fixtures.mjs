#!/usr/bin/env node
/**
 * Test accounts and switches for the Maestro flows, against the LOCAL stack
 * only (scripts/e2e.sh up). Never point this at production.
 *
 *   node fixtures.mjs setup              create a seeker, an employer and a live job
 *   node fixtures.mjs maintenance on|off
 *   node fixtures.mjs min-version <v>    "999.0.0" forces Update required; "reset" undoes
 *   node fixtures.mjs teardown           delete the accounts again
 *
 * `setup` writes the account details to .e2e/maestro.env (KEY=value lines) for
 * run.sh to pass to Maestro with -e.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const stateFile = resolve(root, ".e2e/maestro.env");
const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing: source .e2e/env first.");
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error(`Refusing to run against ${url}: local stack only.`);
const db = createClient(url, key, { auth: { persistSession: false } });

const PASSWORD = "Maestro-Test-2026!";

async function user(email, role, fullName) {
  const { data, error } = await db.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { role, full_name: fullName } });
  if (error) throw error;
  const id = data.user.id;
  const { error: e1 } = await db.from("profiles").upsert({ id, email, role, full_name: fullName, status: "active", onboarding_completed: true });
  if (e1) throw e1;
  if (role === "employer") {
    const { error: e2 } = await db.from("employer_profiles").upsert({ profile_id: id, company_name: `${fullName} Co`, contact_email: email, contact_name: fullName, hq_location: "Riyadh", industry: "Technology" });
    if (e2) throw e2;
  } else {
    const { error: e2 } = await db.from("job_seeker_profiles").upsert({ profile_id: id, location: "Riyadh", headline: "QA candidate", completeness_pct: 80 });
    if (e2) throw e2;
  }
  return id;
}

async function setSetting(k, value) {
  const { error } = await db.from("app_settings").upsert({ key: k, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

const readState = () =>
  existsSync(stateFile) ? Object.fromEntries(readFileSync(stateFile, "utf8").trim().split("\n").filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2).map((x) => x.replace(/^'|'$/g, "")))) : {};

const [cmd, arg] = process.argv.slice(2);
if (cmd === "setup") {
  const run = Date.now().toString(36);
  const seekerEmail = `maestro-seeker-${run}@talentsouq.test`;
  const employerEmail = `maestro-employer-${run}@talentsouq.test`;
  const seekerId = await user(seekerEmail, "job_seeker", "Maestro Seeker");
  const employerId = await user(employerEmail, "employer", "Maestro Employer");
  // Digits only: the app title-cases job titles, so letters would change case.
  const jobTitle = `Maestro QA Engineer ${Date.now() % 1_000_000}`;
  const applicantEmail = `maestro-applicant-${run}@talentsouq.test`;
  const applicantId = await user(applicantEmail, "job_seeker", "Maestro Applicant");
  // Deleted by seeker/10-delete-account.yaml, so no other flow may use it.
  const deleteEmail = `maestro-delete-${run}@talentsouq.test`;
  const deleteId = await user(deleteEmail, "job_seeker", "Maestro Leaver");
  const { data: job, error } = await db.from("jobs").insert({
    employer_id: employerId, title: jobTitle, employment_type: "full_time", location_mode: "remote", location_text: "Riyadh",
    description: "A job created for the mobile end-to-end tests.", status: "active",
    application_deadline: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
  }).select("id").single();
  if (error) throw error;
  // An applicant of its own, so the employer flow doesn't depend on run order.
  const { data: application, error: appError } = await db.from("applications")
    .insert({ job_id: job.id, seeker_id: applicantId, status: "submitted" }).select("id").single();
  if (appError) throw appError;
  // A conversation between the employer and the seeker, for the message screens.
  const { data: thread, error: threadError } = await db.from("message_threads").insert({
    participant_a_id: employerId, participant_b_id: seekerId, employer_id: employerId, seeker_id: seekerId, job_id: job.id,
  }).select("id").single();
  if (threadError) throw threadError;
  const { error: msgError } = await db.from("messages").insert({ thread_id: thread.id, sender_id: employerId, body: "Hello from the Maestro employer" });
  if (msgError) throw msgError;
  const state = {
    SEEKER_EMAIL: seekerEmail, EMPLOYER_EMAIL: employerEmail, PASSWORD, JOB_TITLE: jobTitle, SEEKER_ID: seekerId, EMPLOYER_ID: employerId,
    APPLICANT_ID: applicantId, APPLICANT_EMAIL: applicantEmail, APPLICATION_ID: application.id, THREAD_ID: thread.id, RUN: run,
    DELETE_EMAIL: deleteEmail, DELETE_ID: deleteId,
    // Posted through the app in employer/04-post-job.yaml (digits only: titles are title-cased).
    POST_TITLE: `Maestro Posted Role ${(Date.now() + 7) % 1_000_000}`,
    // Created by the app itself in seeker/04-sign-up.yaml; teardown removes it by address.
    SIGNUP_EMAIL: `maestro-signup-${run}@talentsouq.test`,
  };
  writeFileSync(stateFile, Object.entries(state).map(([k, v]) => `${k}='${v}'`).join("\n") + "\n");
  console.log(`fixtures ready (${run})`);
} else if (cmd === "maintenance") {
  await setSetting("maintenance", { enabled: arg === "on", message_en: "", message_ar: "" });
} else if (cmd === "min-version") {
  const v = arg === "reset" ? "1.0.0" : arg;
  await setSetting("app_versions", { min_ios: v, min_android: v, latest_ios: v === "1.0.0" ? "1.0.0" : v, latest_android: v === "1.0.0" ? "1.0.0" : v });
} else if (cmd === "teardown") {
  const s = readState();
  // DELETE_ID is normally gone already (the flow deleted it): ignore "not found".
  for (const id of [s.SEEKER_ID, s.EMPLOYER_ID, s.APPLICANT_ID, s.DELETE_ID].filter(Boolean)) await db.auth.admin.deleteUser(id).catch(() => {});
  // Accounts the flows created through the app (sign-up): found by address.
  if (s.SIGNUP_EMAIL) {
    const { data: made } = await db.from("profiles").select("id").eq("email", s.SIGNUP_EMAIL);
    for (const { id } of made ?? []) await db.auth.admin.deleteUser(id);
  }
  // Jobs the employer flows posted belong to the employer and go with it.
  await setSetting("maintenance", { enabled: false, message_en: "", message_ar: "" });
  console.log("fixtures removed");
} else {
  console.error("usage: fixtures.mjs setup | maintenance on|off | min-version <v>|reset | teardown");
  process.exit(2);
}
