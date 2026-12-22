import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, makeUser, wsOpts } from "../helpers";

/**
 * Shared pieces for the Edge Function contract tests (one file per function).
 * They run against the local E2E stack (`scripts/e2e.sh up`, then load
 * .e2e/env): every function served for real, outside calls going to
 * tools/e2e-mocks and stripe-mock. Skipped when the stack isn't up.
 */
export const FN = process.env.E2E_FUNCTIONS_URL ?? "";
export const MOCKS = process.env.E2E_MOCKS_URL ?? "";
export const READY = Boolean(FN && MOCKS && SERVICE);
export const describeStack = READY ? describe : describe.skip;

export const service = createClient(URL, SERVICE || "missing", wsOpts);

/** A service-role JWT with a made-up signature: the gateway must refuse it. */
export const FORGED_SERVICE = [
  Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
  Buffer.from(JSON.stringify({ role: "service_role", iss: "supabase", exp: 4102444800 })).toString("base64url"),
  "not-a-real-signature",
].join(".");

export type Reply = { status: number; body: any; text: string; headers: Headers };

export async function call(
  name: string,
  opts: { token?: string | null; body?: unknown; raw?: string; method?: string; headers?: Record<string, string>; query?: string; redirect?: RequestRedirect } = {},
): Promise<Reply> {
  const headers: Record<string, string> = { "content-type": "application/json", ...(opts.headers ?? {}) };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.token) headers.apikey = ANON;
  const res = await fetch(`${FN}/${name}${opts.query ?? ""}`, {
    method: opts.method ?? "POST",
    headers,
    body: opts.method === "GET" || opts.method === "OPTIONS" ? undefined : opts.raw ?? JSON.stringify(opts.body ?? {}),
    redirect: opts.redirect ?? "manual",
  });
  const text = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { status: res.status, body, text, headers: res.headers };
}

export type TestUser = Awaited<ReturnType<typeof makeUser>> & { token: string };

export async function user(role: "job_seeker" | "employer"): Promise<TestUser> {
  const u = await makeUser(role);
  const { data } = await u.client.auth.getSession();
  return { ...u, token: data.session!.access_token };
}

export async function dropUsers(...users: (TestUser | undefined)[]) {
  for (const u of users) if (u) await service.auth.admin.deleteUser(u.id);
}

export const mock = {
  reset: () => fetch(`${MOCKS}/__mock/reset`, { method: "POST", body: "{}" }),
  fail: (provider: string, status = 500) =>
    fetch(`${MOCKS}/__mock/fail`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider, status }) }),
  requests: async (provider: string) => (await fetch(`${MOCKS}/__mock/requests?provider=${provider}`)).json() as Promise<any[]>,
};

export const ANON_KEY = ANON;
export const SERVICE_KEY = SERVICE;

/** Stripe's webhook signature: `t=<ts>,v1=HMAC-SHA256(secret, "<ts>.<payload>")`. */
export function stripeSignature(payload: string, secret = process.env.E2E_STRIPE_WEBHOOK_SECRET ?? "") {
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

/** Svix (Resend) signature headers over `<id>.<ts>.<body>`, keyed by the base64 part of `whsec_…`. */
export function svixHeaders(body: string, secret = process.env.E2E_RESEND_WEBHOOK_SECRET ?? "") {
  const id = `msg_${Date.now()}`;
  const ts = String(Math.floor(Date.now() / 1000));
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const sig = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
  return { "svix-id": id, "svix-timestamp": ts, "svix-signature": `v1,${sig}` };
}

/**
 * The checks every function must pass for its kind of caller:
 *  - service: only the service role. Anon, a signed-in user and a forged
 *    service token are refused, and a missing body is a 4xx.
 *  - user: any signed-in user. No token, anon and a forged token are refused;
 *    the browser preflight works; broken JSON is a 4xx, never a crash.
 */
export function standardContract(name: string, kind: "service" | "user") {
  describe(`${name}: who may call it`, () => {
    let someone: TestUser;
    beforeAll(async () => {
      someone = await user("job_seeker");
    });
    afterAll(() => dropUsers(someone));

    test("a request with no token is refused", async () => {
      expect((await call(name, { token: null })).status).toBe(401);
    });

    test("a forged service-role token is refused", async () => {
      expect((await call(name, { token: FORGED_SERVICE })).status).toBe(401);
    });

    if (kind === "service") {
      test("the public anon key is refused", async () => {
        expect((await call(name, { token: ANON })).status).toBe(401);
      });
      test("a signed-in app user is refused", async () => {
        expect((await call(name, { token: someone.token })).status).toBe(401);
      });
    }

    if (kind === "user") {
      test("the public anon key (no user) is refused", async () => {
        expect([401, 403]).toContain((await call(name, { token: ANON })).status);
      });
      test("the browser preflight is answered with CORS headers", async () => {
        const res = await call(name, { method: "OPTIONS" });
        expect(res.status).toBeLessThan(300);
        expect(res.headers.get("access-control-allow-origin")).toBe("*");
      });
      test("broken JSON from a signed-in user is a 4xx, not a crash", async () => {
        const res = await call(name, { token: someone.token, raw: "{not json" });
        expect(res.status).toBeGreaterThanOrEqual(400);
        expect(res.status).toBeLessThan(500);
      });
    }
  });
}

/**
 * B6: fills the caller's counter right up to the limit (straight through
 * public.rate_limit_hit, as the function itself would), then expects the next
 * real call to be refused with a friendly 429 and a Retry-After header.
 * `max` and the 3600 s window mirror LIMITS in _shared/rate-limit.ts.
 */
export function rateLimitContract(
  name: string,
  setup: () => Promise<{ key: string; send: () => Promise<Reply>; cleanup?: () => Promise<unknown> }>,
  max: number,
  bucket = name,
) {
  test(`${name}: the ${max + 1}th call in an hour is a friendly 429`, async () => {
    const { key, send, cleanup } = await setup();
    try {
      for (let i = 0; i < max; i++) {
        const { error } = await service.rpc("rate_limit_hit", { p_bucket: bucket, p_key: key, p_limit: max, p_window_seconds: 3600 });
        expect(error).toBeNull();
      }
      const res = await send();
      expect(res.status).toBe(429);
      expect(res.body?.error).toBe("rate_limited");
      expect(res.body?.message_ar).toBeTruthy();
      expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    } finally {
      await cleanup?.();
    }
  });
}
