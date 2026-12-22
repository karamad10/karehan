// Run: node --test supabase/functions/_shared/scanner.test.ts (a stand-in for Deno.env).
import { test } from "node:test";
import assert from "node:assert/strict";

const env: Record<string, string> = {};
(globalThis as any).Deno = { env: { get: (k: string) => env[k] } };
const { scan, scannerRequired } = await import("./scanner.ts");

const reply = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

test("off until SCANNER_URL is set", async () => {
  delete env.SCANNER_URL;
  assert.deepEqual(await scan(new Uint8Array([1]), "u/cv.pdf", reply(200, { clean: true })), { status: "off" });
});

test("clean, infected, outage", async () => {
  env.SCANNER_URL = "https://scan.example";
  env.SCANNER_TOKEN = "secret";
  let seen: Request | null = null;
  const capture = (async (url: string, init: RequestInit) => {
    seen = new Request(url, init);
    return new Response(JSON.stringify({ clean: true, engine: "ClamAV test" }));
  }) as unknown as typeof fetch;
  assert.deepEqual(await scan(new Uint8Array([1]), "u/cv.pdf", capture), { status: "clean", engine: "ClamAV test" });
  assert.equal(seen!.url, "https://scan.example/scan");
  assert.equal(seen!.headers.get("authorization"), "Bearer secret");
  assert.deepEqual(await scan(new Uint8Array([1]), "u/cv.pdf", reply(200, { clean: false, signature: "Eicar-Test-Signature" })), { status: "infected", signature: "Eicar-Test-Signature" });
  assert.equal((await scan(new Uint8Array([1]), "u/cv.pdf", reply(503, {}))).status, "unavailable");
  const boom = (async () => { throw new Error("connection refused"); }) as unknown as typeof fetch;
  assert.deepEqual(await scan(new Uint8Array([1]), "u/cv.pdf", boom), { status: "unavailable", error: "connection refused" });
});

test("SCANNER_REQUIRED", () => {
  env.SCANNER_REQUIRED = "true";
  assert.equal(scannerRequired(), true);
  delete env.SCANNER_REQUIRED;
  assert.equal(scannerRequired(), false);
});
