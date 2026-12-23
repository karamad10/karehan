// Our own production check, called by pg_cron every 10 minutes (and once a day
// with {"mode":"daily"} for the summary email). GitHub starts scheduled runs
// hours late or not at all, so the outside monitor is only the second look:
// it notices when this function, or Supabase itself, has stopped.
//
// Alerts go out by email (Resend) and phone push (ntfy) after two failed runs
// in a row (counted errors: at once), and again on recovery. Service role only.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { adminClient, isServiceRoleRequest } from "../_shared/supabase.ts";
import { withOps } from "../_shared/ops.ts";
import { jsonResponse } from "../_shared/http.ts";
import { mockProvidersUrl, providerUrl } from "../_shared/providers.ts";
import { readHealth } from "../_shared/ops-read.ts";
import { FUNCTION_ERRORS } from "../_shared/ops-health.ts";
import {
  type CheckResult, dailyMessage, decide, downMessage, type Message, type OpenCheck, pageIsUp, silentProblem, upMessage, webhookIsUp,
} from "../_shared/ops-alert.ts";

const PAGES: Record<string, string> = {
  "Website home": "https://talentsouq.it.com/",
  "Website privacy page": "https://talentsouq.it.com/privacy",
  "Website terms page": "https://talentsouq.it.com/terms",
  "Admin sign-in page": "https://admin.talentsouq.it.com/login",
};
const WEBHOOKS: Record<string, string> = {
  "Stripe webhook endpoint": "stripe-webhook",
  "Resend webhook endpoint": "resend-webhook",
};

type Reply = { status: number; authenticate: string | null; body: string; why: string };

async function request(url: string, init: RequestInit = {}): Promise<Reply> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    const body = await res.text();
    return { status: res.status, authenticate: res.headers.get("www-authenticate"), body, why: `HTTP ${res.status}` };
  } catch (e) {
    return { status: 0, authenticate: null, body: "", why: e instanceof Error && e.name === "TimeoutError" ? "timed out" : "no answer" };
  }
}

/** One retry after 5 s for network errors and 5xx, to ride out blips. */
async function requestTwice(url: string, init?: RequestInit): Promise<Reply> {
  const first = await request(url, init);
  if (first.status !== 0 && first.status < 500) return first;
  await new Promise((r) => setTimeout(r, 5000));
  return request(url, init);
}

function checkPages(): Promise<CheckResult[]> {
  const mock = mockProvidersUrl();
  return Promise.all(Object.entries(PAGES).map(async ([name, real]) => {
    const r = await requestTwice(mock ? `${mock}/site` : real);
    return { name, ok: pageIsUp(r.status, r.authenticate), detail: `${real}: ${r.why}` };
  }));
}

function checkWebhooks(): Promise<CheckResult[]> {
  return Promise.all(Object.entries(WEBHOOKS).map(async ([name, fn]) => {
    const r = await requestTwice(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${fn}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    return { name, ok: webhookIsUp(r.status, r.body), detail: `Unsigned test request: ${r.why} (expected the function to answer "bad signature")` };
  }));
}

/** Signs in as the monitor account and loads what the app loads first. Returns what went wrong, or "". */
async function trySignIn(email: string, password: string): Promise<string> {
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(10_000) }) },
  });
  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return `Sign-in failed: ${error.message}`;
    const [jobs, profile] = await Promise.all([
      client.from("jobs").select("id").eq("status", "active").limit(1),
      client.from("profiles").select("id").eq("id", data.user.id),
    ]);
    // Close this session, or every run would leave one behind.
    await client.auth.signOut({ scope: "local" });
    if (jobs.error) return `Loading jobs failed: ${jobs.error.message}`;
    if (!jobs.data.length) return "Signed in, but no active jobs came back";
    if (profile.error) return `Loading the profile failed: ${profile.error.message}`;
    return profile.data.length === 1 ? "" : "Signed in, but the profile did not load";
  } catch (e) {
    return `Sign-in failed: ${e instanceof Error ? e.message : "unknown error"}`;
  }
}

/** Left out until the monitor account's login is set as function secrets. */
async function checkSignIn(): Promise<CheckResult[]> {
  const email = Deno.env.get("MONITOR_EMAIL");
  const password = Deno.env.get("MONITOR_PASSWORD");
  if (!email || !password) return [];
  let detail = await trySignIn(email, password);
  if (detail) {
    await new Promise((r) => setTimeout(r, 5000));
    detail = await trySignIn(email, password);
  }
  return [{ name: "Sign-in, jobs and profile", ok: !detail, detail }];
}

async function sendEmail(m: Message): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  const to = (Deno.env.get("ALERT_EMAIL_TO") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!key || !to.length) return false;
  const r = await request(providerUrl("resend"), {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "TalentSouq Monitor <monitor@talentsouq.it.com>", to, subject: m.title, text: m.text }),
  });
  return r.status === 200;
}

async function sendPush(m: Message): Promise<boolean> {
  const topic = Deno.env.get("NTFY_TOPIC");
  if (!topic) return false;
  const r = await request(providerUrl("ntfy"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic, title: m.title, message: m.text, priority: m.urgent ? 4 : 3 }),
  });
  return r.status === 200;
}

/** True when the message reached at least one channel. */
async function notify(m: Message): Promise<boolean> {
  return (await Promise.all([sendEmail(m), sendPush(m)])).some(Boolean);
}

Deno.serve(withOps("ops-alert", async (req) => {
  if (!isServiceRoleRequest(req)) return jsonResponse({ error: "unauthorized" }, 401);
  const { mode } = await req.json().catch(() => ({ mode: undefined }));
  const admin = adminClient();

  if (mode === "test") {
    const m = { title: "TalentSouq: test alert", text: "This is a test. If you can read it, alerts reach you here.", urgent: false };
    const [email, push] = await Promise.all([sendEmail(m), sendPush(m)]);
    return jsonResponse({ email, push });
  }

  const { data: before, error } = await admin.from("ops_alert_state").select("name, fails, alerted, since, detail");
  if (error) return jsonResponse({ error: "could not read the open problems" }, 500);

  if (mode === "daily") {
    // Email only: the daily note shouldn't buzz a phone.
    const { data: run } = await admin.from("ops_alert_runs").select("last_run_at").maybeSingle();
    const sent = await sendEmail(dailyMessage(before as OpenCheck[], silentProblem(run?.last_run_at ?? null, new Date())));
    return sent ? jsonResponse({ sent }) : jsonResponse({ error: "the daily email was not sent" }, 502);
  }

  const [pages, webhooks, signIn, backend] = await Promise.all([
    checkPages(), checkWebhooks(), checkSignIn(), readHealth(admin),
  ]);
  const results: CheckResult[] = [
    ...pages, ...webhooks, ...signIn,
    // Its own errors are for the outside monitor: here they would only repeat an alert that couldn't be sent.
    ...backend.checks.filter((c) => c.name !== `${FUNCTION_ERRORS}ops-alert`),
  ];
  const now = new Date().toISOString();
  const { open, down, up } = decide(before as OpenCheck[], results, now, backend.unread);

  // A message that reached nobody is tried again on the next run: a new problem
  // stays "not alerted", and a recovered one stays open.
  const downSent = down.length > 0 && await notify(downMessage(down));
  if (downSent) for (const c of down) c.alerted = true;
  const upSent = up.length > 0 && await notify(upMessage(up));
  const keep = upSent ? open : [...open, ...up];

  const names = new Set(keep.map((c) => c.name));
  const gone = (before as OpenCheck[]).map((c) => c.name).filter((n) => !names.has(n));
  const saved = await Promise.all([
    keep.length ? admin.from("ops_alert_state").upsert(keep) : { error: null },
    gone.length ? admin.from("ops_alert_state").delete().in("name", gone) : { error: null },
    admin.from("ops_alert_runs").upsert({ id: true, last_run_at: now }),
  ]);
  if (saved.some((s) => s.error)) return jsonResponse({ error: "could not save the open problems" }, 500);
  if ((down.length && !downSent) || (up.length && !upSent)) return jsonResponse({ error: "the alert reached no one" }, 502);

  return jsonResponse({ checks: results.map(({ name, ok }) => ({ name, ok })), alerted: down.length, recovered: up.length });
}));
