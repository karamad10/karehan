import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";

export type CheckStatus = "ok" | "warn" | "down";

export type Check = {
  name: string;
  status: CheckStatus;
  detail: string;
  latencyMs?: number;
};

async function timed<T>(fn: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = Date.now();
  const result = await fn();
  return { result, ms: Date.now() - start };
}

/** A request that timed out, was refused, or hit DNS failure — the endpoint
 * is not reachable at all, as opposed to reachable-but-erroring. */
function isNetworkFailure(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TypeError");
}

async function checkDatabase(): Promise<Check> {
  try {
    const { ms, result } = await timed(async () =>
      supabaseAdmin().from("profiles").select("id", { count: "exact", head: true }),
    );
    if (result.error) return { name: "Database", status: "down", detail: result.error.message, latencyMs: ms };
    return { name: "Database", status: "ok", detail: `${result.count ?? 0} profiles reachable`, latencyMs: ms };
  } catch (err) {
    return { name: "Database", status: "down", detail: err instanceof Error ? err.message : "Unknown error" };
  }
}

async function checkAuth(): Promise<Check> {
  try {
    const { ms, result } = await timed(() => supabaseAdmin().auth.admin.listUsers({ perPage: 1 }));
    if (result.error) return { name: "Auth", status: "down", detail: result.error.message, latencyMs: ms };
    return { name: "Auth", status: "ok", detail: "Admin API reachable", latencyMs: ms };
  } catch (err) {
    return { name: "Auth", status: "down", detail: err instanceof Error ? err.message : "Unknown error" };
  }
}

const REQUIRED_BUCKETS = ["cvs", "post-images", "company-media"];

async function checkStorage(): Promise<Check> {
  try {
    const { ms, result } = await timed(() => supabaseAdmin().storage.listBuckets());
    if (result.error) return { name: "Storage", status: "down", detail: result.error.message, latencyMs: ms };
    const names = new Set((result.data ?? []).map((b) => b.name));
    const missing = REQUIRED_BUCKETS.filter((b) => !names.has(b));
    if (missing.length) {
      return { name: "Storage", status: "warn", detail: `Missing bucket(s): ${missing.join(", ")}`, latencyMs: ms };
    }
    return { name: "Storage", status: "ok", detail: `${names.size} buckets, all required present`, latencyMs: ms };
  } catch (err) {
    return { name: "Storage", status: "down", detail: err instanceof Error ? err.message : "Unknown error" };
  }
}

// Every deployed Edge Function. Probed with OPTIONS — Supabase's gateway
// answers CORS preflight before JWT verification, so this reaches the
// function (proving it's deployed and warm) without executing its side
// effects (sending an email/push, charging a credit, hitting Stripe/Claude).
const EDGE_FUNCTIONS = [
  "send-email",
  "send-push",
  "create-checkout-session",
  "create-portal-session",
  "stripe-webhook",
  "job-news",
  "ai-parse-intent",
  "ai-embed-job",
  "ai-run-match",
  "ai-weekly-match",
  "ai-profile-assist",
  "ai-recruiter-assist",
] as const;

async function checkEdgeFunction(name: string, baseUrl: string): Promise<Check> {
  try {
    const { ms, result } = await timed(() =>
      fetch(`${baseUrl}/functions/v1/${name}`, {
        method: "OPTIONS",
        signal: AbortSignal.timeout(6000),
      }),
    );
    if (result.status === 204 || result.status === 200) {
      return { name, status: "ok", detail: "Answering", latencyMs: ms };
    }
    // Functions that don't handle browser preflights answer OPTIONS with their own
    // sign-in check (401/400). That still proves the function is deployed and
    // running, so it's healthy. Only 404 (not deployed) and 5xx (crashing) are not.
    if (result.status === 401 || result.status === 400 || result.status === 403 || result.status === 405) {
      return { name, status: "ok", detail: `Answering (${result.status}: asks for sign-in)`, latencyMs: ms };
    }
    return { name, status: result.status === 404 ? "down" : "warn", detail: `Unexpected status ${result.status}`, latencyMs: ms };
  } catch (err) {
    if (isNetworkFailure(err)) {
      return { name, status: "down", detail: "Unreachable — timed out or connection refused" };
    }
    return { name, status: "down", detail: err instanceof Error ? err.message : "Unknown error" };
  }
}

async function checkUrl(label: string, url: string): Promise<Check> {
  try {
    const { ms, result } = await timed(() =>
      fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(6000) }),
    );
    if (result.status >= 200 && result.status < 300) {
      return { name: label, status: "ok", detail: `${result.status}`, latencyMs: ms };
    }
    if (result.status >= 300 && result.status < 400) {
      return { name: label, status: "warn", detail: `Redirects (${result.status}) — store review requires a direct 200`, latencyMs: ms };
    }
    return { name: label, status: "down", detail: `HTTP ${result.status}`, latencyMs: ms };
  } catch (err) {
    if (isNetworkFailure(err)) {
      return { name: label, status: "down", detail: "Unreachable — DNS, TLS, or connection failure" };
    }
    return { name: label, status: "down", detail: err instanceof Error ? err.message : "Unknown error" };
  }
}

/** content-type must be application/json with no redirect, or Apple/Google
 * verification silently fails — see TODO.md (Play SHA-256). */
async function checkWellKnown(label: string, url: string): Promise<Check> {
  try {
    const { ms, result } = await timed(() =>
      fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(6000) }),
    );
    if (result.status !== 200) {
      const detail = result.status >= 300 && result.status < 400
        ? `Redirects (${result.status}) — deep-link verification requires no redirect`
        : `HTTP ${result.status}`;
      return { name: label, status: "down", detail, latencyMs: ms };
    }
    const ct = result.headers.get("content-type") ?? "";
    if (!ct.includes("json")) {
      return { name: label, status: "warn", detail: `content-type is "${ct}", expected application/json`, latencyMs: ms };
    }
    const body = await result.text();
    if (body.includes("REPLACE_WITH")) {
      return { name: label, status: "warn", detail: "Served, but still has an unfilled placeholder value", latencyMs: ms };
    }
    return { name: label, status: "ok", detail: "200, application/json", latencyMs: ms };
  } catch (err) {
    if (isNetworkFailure(err)) {
      return { name: label, status: "down", detail: "Unreachable — DNS, TLS, or connection failure" };
    }
    return { name: label, status: "down", detail: err instanceof Error ? err.message : "Unknown error" };
  }
}

export type HealthReport = {
  core: Check[];
  edgeFunctions: Check[];
  publicWeb: Check[];
};

export async function runHealthChecks(): Promise<HealthReport> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

  const [core, edgeFunctions, publicWeb] = await Promise.all([
    Promise.all([checkDatabase(), checkAuth(), checkStorage()]),
    Promise.all(EDGE_FUNCTIONS.map((fn) => checkEdgeFunction(fn, supabaseUrl))),
    Promise.all([
      checkUrl("talentsouq.it.com", "https://talentsouq.it.com/"),
      checkUrl("talentsouq.it.com/privacy", "https://talentsouq.it.com/privacy"),
      checkUrl("talentsouq.it.com/terms", "https://talentsouq.it.com/terms"),
      checkWellKnown(".well-known/apple-app-site-association", "https://talentsouq.it.com/.well-known/apple-app-site-association"),
      checkWellKnown(".well-known/assetlinks.json", "https://talentsouq.it.com/.well-known/assetlinks.json"),
      checkUrl("Admin (Vercel)", "https://karehan-admin.vercel.app/login"), // "/" always redirects to sign-in
    ]),
  ]);

  return { core, edgeFunctions, publicWeb };
}
