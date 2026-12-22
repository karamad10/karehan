// Launch-week load, as the app and website really send it. Started by run.sh.
//   X=1  launch week: 500 people, 50 searches/s, 20 applications/min, 5 AI drafts/min
//   X=3  three times that
// PROD=1 keeps only read-only public requests, slowly (see README).
import http from "k6/http";
import crypto from "k6/crypto";
import encoding from "k6/encoding";
import { check } from "k6";
import exec from "k6/execution";

const REST = __ENV.REST_URL, AUTH = __ENV.AUTH_URL, FUNCTIONS = __ENV.FUNCTIONS_URL;
const ANON = __ENV.ANON_KEY;
const X = Number(__ENV.X || 1);
const DURATION = __ENV.DURATION || "60s";
const PROD = __ENV.PROD === "1";

const id = (block, n) => `10ad0000-0000-4000-${block}-${String(n).padStart(12, "0")}`;
const seeker = () => id("8000", 1 + Math.floor(Math.random() * 1000));
const employer = () => id("9000", 1 + Math.floor(Math.random() * 500));
// Job n is expired when (n / 200) % 10 is 0 and closed when it is 1 (seed.sql).
const JOBS = Number(__ENV.JOBS || 10000);
const live = (k) => id("a000", JOBS < 2000 ? 400 + (k % (JOBS - 400)) : 2000 * (k % (JOBS / 2000)) + 400 + (Math.floor(k / 5) % 1600));
const job = () => live(Math.floor(Math.random() * 8000));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const today = new Date().toISOString().slice(0, 10);

// Signed like a real session. Local only: the secret is the CLI's public default.
const tokens = {};
function jwt(sub) {
  if (tokens[sub]) return tokens[sub];
  const b64 = (o) => encoding.b64encode(JSON.stringify(o), "rawurl");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 7200 })}`;
  return (tokens[sub] = `${body}.${crypto.hmac("sha256", __ENV.JWT_SECRET, body, "base64rawurl")}`);
}
const headers = (sub, extra) => ({ apikey: ANON, Authorization: `Bearer ${sub ? jwt(sub) : ANON}`, "Content-Type": "application/json", "Accept-Encoding": "gzip", ...extra });
const ok = (r) => check(r, { "status 2xx": (x) => x.status >= 200 && x.status < 300 });
const get = (name, path, sub, extra) => ok(http.get(`${REST}/${path}`, { headers: headers(sub, extra), tags: { name } }));
const rpc = (name, path, body, sub) => ok(http.post(`${REST}/rpc/${path}`, JSON.stringify(body), { headers: headers(sub), tags: { name } }));

const COLUMNS = __ENV.JOB_COLUMNS || "*";
const CARD_COLUMNS = COLUMNS.replace(",description,description_ar", "");
const CARD = encodeURIComponent(`${CARD_COLUMNS},employer_profiles(company_name,logo_url,is_featured_employer,license_verified),job_skills(skills(name))`);
const LIVE = `status=eq.active&application_deadline=gte.${today}`;
const QUERIES = ["accountant", "engineer dubai", "محاسب", "nurse riyadh", "مهندس دبي", "driver", "sales", "سائق", "teacher doha", "hr"];

export function search() {
  const q = pick(QUERIES);
  // The website keeps each answer for 5 minutes, so few of its searches reach the database.
  if (PROD || Math.random() < 0.1) return rpc("website search", "public_jobs", { p_q: q, p_limit: 60 }, null);
  rpc("app search", `search_jobs?select=${CARD}&${LIVE}&offset=0&limit=20`, { p_query: q, p_location: null }, seeker());
}

export function browse() {
  if (PROD) return Math.random() < 0.5 ? rpc("website board", "public_jobs", { p_limit: 60 }, null) : rpc("app status", "get_app_status", {}, null);
  const me = seeker();
  const r = Math.random();
  if (r < 0.3) get("app feed", `jobs?select=${CARD}&order=is_featured.desc,created_at.desc&${LIVE}&offset=0&limit=20`, me);
  else if (r < 0.35) get("filter count", `jobs?select=id&${LIVE}&category=in.(Sales,Finance)&limit=1`, me, { Prefer: "count=exact" });
  else if (r < 0.6) get("job detail", `jobs?select=${encodeURIComponent(`${COLUMNS},employer_profiles(company_name,logo_url,industry,description,is_featured_employer)`)}&id=eq.${job()}`, me);
  else if (r < 0.7) get("my applications", `applications?select=id,status,created_at,job_id,is_external,jobs(title,apply_url,is_confidential,employer_profiles(company_name))&seeker_id=eq.${me}&order=created_at.desc`, me);
  else if (r < 0.8) get("notifications", `notifications?select=*&user_id=eq.${me}&order=created_at.desc&limit=100`, me);
  else if (r < 0.85) get("messages", `messages?select=id,sender_id,body,created_at,profiles(full_name,avatar_url)&thread_id=eq.${id("b000", Number(me.slice(-12)))}&order=created_at.asc`, me);
  else if (r < 0.86) rpc("website board", "public_jobs", { p_limit: 60 }, null);
  else {
    const boss = employer();
    const s = Math.random();
    if (s < 0.4) get("applicant list of 1500", `applications?select=id,status,created_at,seeker_id,job_seeker_profiles(headline,profiles(full_name,avatar_url))&job_id=eq.${id("a000", 2)}&order=created_at.desc`, id("9000", 3));
    else if (s < 0.7) get("employer jobs", `jobs?select=${COLUMNS},applications(status,created_at)&employer_id=eq.${boss}&order=created_at.desc`, boss);
    else if (s < 0.9) rpc("candidate search", "search_candidates", { p_filters: { keyword: pick(["nurse", "engineer", "Dubai"]) }, p_limit: 20, p_offset: 20 }, boss);
    else rpc("candidate count", "search_candidates_count", { p_filters: { keyword: pick(["nurse", "engineer", "Dubai"]) } }, boss);
  }
}

export function apply() {
  const n = 5000 + exec.scenario.iterationInTest + Number(__ENV.OFFSET || 0);
  ok(http.post(`${REST}/applications`, JSON.stringify({ job_id: live(n), seeker_id: id("8000", n), cover_letter: "Load test" }), { headers: headers(id("8000", n), { Prefer: "return=minimal" }), tags: { name: "apply" } }));
}

export function message() {
  const n = 1 + Math.floor(Math.random() * 1000);
  ok(http.post(`${REST}/messages`, JSON.stringify({ thread_id: id("b000", n), sender_id: id("8000", n), body: "Is the job still open?" }), { headers: headers(id("8000", n), { Prefer: "return=minimal" }), tags: { name: "send message" } }));
}

export function login() {
  const n = 1 + Math.floor(Math.random() * 20000);
  ok(http.post(`${AUTH}/token?grant_type=password`, JSON.stringify({ email: `load-job_seeker-${n}@load.test`, password: "LoadTest!2026" }), { headers: { apikey: ANON, "Content-Type": "application/json" }, tags: { name: "login" } }));
}

export function aiDraft() {
  const me = id("8000", 10000 + exec.scenario.iterationInTest + Number(__ENV.OFFSET || 0));
  ok(http.post(`${FUNCTIONS}/ai-profile-assist`, JSON.stringify({ action: "bio" }), { headers: headers(me), tags: { name: "AI draft with fake AI" }, timeout: "30s" }));
}

// 15 seconds to build up, then DURATION at full rate.
const rate = (fn, perMinute) => {
  const target = Math.max(1, Math.round(perMinute * X));
  return {
    executor: "ramping-arrival-rate", exec: fn, startRate: 0, timeUnit: "1m",
    stages: [{ target, duration: PROD ? "5s" : "15s" }, { target, duration: DURATION }],
    preAllocatedVUs: Math.min(300, 5 + Math.ceil(target / 60)), maxVUs: 500 * Math.max(1, Math.ceil(X)),
  };
};
const names = ["app feed", "app search", "website search", "website board", "filter count", "job detail", "my applications", "notifications", "messages",
  "applicant list of 1500", "employer jobs", "candidate search", "candidate count", "apply", "send message", "login", "AI draft with fake AI", "app status"];

export const options = {
  scenarios: PROD
    ? { search: rate("search", 120), browse: rate("browse", 180) }
    : {
        search: rate("search", 50 * 60), // 50 a second
        browse: rate("browse", 50 * 60), // 500 people opening a screen every 10 seconds
        apply: rate("apply", 20), message: rate("message", 60), login: rate("login", 60), ai: rate("aiDraft", 5),
      },
  // Thresholds that always pass, to get a p95 per request type in the summary.
  thresholds: { ...Object.fromEntries(names.map((n) => [`http_req_duration{name:${n}}`, ["p(95)>=0"]])), ...Object.fromEntries(names.map((n) => [`http_req_failed{name:${n}}`, ["rate>=0"]])),
    ...Object.fromEntries(names.map((n) => [`http_reqs{name:${n}}`, ["count>=0"]])) },
  summaryTrendStats: ["med", "p(95)", "max"],
};

export function handleSummary(data) {
  const m = data.metrics;
  const v = (k) => (m[k] ? m[k].values : {});
  const total = v("http_reqs"), dropped = v("dropped_iterations").count || 0;
  const rows = names.map((n) => ({ request: n, count: v(`http_reqs{name:${n}}`).count || 0, median_ms: Math.round(v(`http_req_duration{name:${n}}`).med || 0),
    p95_ms: Math.round(v(`http_req_duration{name:${n}}`)["p(95)"] || 0), errors_pct: +((v(`http_req_failed{name:${n}}`).rate || 0) * 100).toFixed(2) })).filter((r) => r.count);
  const out = { x: X, duration: DURATION, requests: total.count, per_second: +total.rate.toFixed(1), errors_pct: +(v("http_req_failed").rate * 100).toFixed(2),
    not_started: dropped, p95_ms: Math.round(v("http_req_duration")["p(95)"]), received_mb: +(v("data_received").count / 1e6).toFixed(1), rows };
  const pad = (s, n) => String(s).padEnd(n);
  const text = [`\n${X}×: ${out.requests} requests, ${out.per_second}/s, p95 ${out.p95_ms} ms, errors ${out.errors_pct}%, never started ${dropped}, ${out.received_mb} MB received`,
    pad("request", 26) + pad("count", 8) + pad("median", 9) + pad("p95", 9) + "errors", ...rows.map((r) => pad(r.request, 26) + pad(r.count, 8) + pad(r.median_ms, 9) + pad(r.p95_ms, 9) + r.errors_pct + "%"), ""].join("\n");
  return { stdout: text, [__ENV.OUT || "summary.json"]: JSON.stringify(out, null, 2) };
}
