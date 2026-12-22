// Where the Edge Functions send their outside calls (AI, email, push, news,
// Stripe), with one switch for tests.
//
// In tests the functions run against a local Supabase stack, and the
// E2E_MOCK_PROVIDERS_URL secret points every outside call at the local mock
// server (tools/e2e-mocks) instead, so tests are free, deterministic and never
// send a real email, push or charge.
//
// The override is honoured ONLY when SUPABASE_URL is a local address. Hosted
// Supabase URLs are https://<ref>.supabase.co, so even if the secret were set
// in production by mistake, production would still call the real providers.

const REAL = {
  anthropic: "https://api.anthropic.com/v1/messages",
  voyage: "https://api.voyageai.com/v1/embeddings",
  resend: "https://api.resend.com/emails",
  expoPush: "https://exp.host/--/api/v2/push/send",
  ntfy: "https://ntfy.sh",
  jobNews:
    "https://news.google.com/rss/search?q=jobs%20hiring%20employment%20workforce&hl=en&gl=US&ceid=US:en",
} as const;

export type Provider = keyof typeof REAL;

const LOCAL_SUPABASE = /^http:\/\/(127\.0\.0\.1|localhost|kong|host\.docker\.internal|supabase_kong_[a-z0-9_-]+)(:\d+)?(\/|$)/;

export function isLocalSupabase(url = Deno.env.get("SUPABASE_URL") ?? ""): boolean {
  return LOCAL_SUPABASE.test(url);
}

/** Base URL of the local mock server, or null when calls should go to the real providers. */
export function mockProvidersUrl(): string | null {
  const override = Deno.env.get("E2E_MOCK_PROVIDERS_URL");
  if (!override || !isLocalSupabase()) return null;
  return override.replace(/\/+$/, "");
}

/** The URL to call for `provider`: the real one, or its local mock in tests. */
export function providerUrl(provider: Provider): string {
  const mock = mockProvidersUrl();
  return mock ? `${mock}/${provider}` : REAL[provider];
}

/**
 * Extra Stripe client options. In tests they point the Stripe SDK at the
 * stripe-mock container (E2E_STRIPE_MOCK_URL, e.g. http://host.docker.internal:12111);
 * otherwise they are empty and the SDK talks to api.stripe.com as usual.
 */
export function stripeHostOptions(): { host?: string; port?: number; protocol?: "http" | "https" } {
  const mock = Deno.env.get("E2E_STRIPE_MOCK_URL");
  if (!mock || !isLocalSupabase()) return {};
  const url = new URL(mock);
  return {
    host: url.hostname,
    port: Number(url.port || (url.protocol === "https:" ? 443 : 80)),
    protocol: url.protocol === "https:" ? "https" : "http",
  };
}
