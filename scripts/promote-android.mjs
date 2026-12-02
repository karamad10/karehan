#!/usr/bin/env node
// Promote an Android build from the Play internal track to closed testing.
//
//   pnpm run promote          → the newest build on internal testing
//   pnpm run promote 45       → that build (must already be on internal testing)
//
// `pnpm run deploy` only submits to internal testing; closed-testing testers
// (the 12 × 14 days Play needs before production) stay on the old build until
// this runs. Uses the same service-account key as EAS Submit
// (apps/mobile/google-play-service-account.json). Prints both tracks after.
import { readFileSync } from "node:fs";
import { sign } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const PACKAGE = "com.karehan.app";
const FROM = "internal";
const TO = "alpha"; // Play's API name for the closed-testing track

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = join(root, "apps/mobile/google-play-service-account.json");
const wanted = process.argv[2];
if (wanted && !/^\d+$/.test(wanted)) {
  console.error(`✗ "${wanted}" is not a build number. Usage: pnpm run promote [build number]`);
  process.exit(1);
}

const sa = JSON.parse(readFileSync(keyPath, "utf8"));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
  iss: sa.client_email,
  scope: "https://www.googleapis.com/auth/androidpublisher",
  aud: "https://oauth2.googleapis.com/token",
  iat: now,
  exp: now + 600,
})}`;
const jwt = `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), sa.private_key).toString("base64url")}`;

const token = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
}).then((r) => r.json());
if (!token.access_token) {
  console.error("✗ Could not sign in to Google Play:", token.error_description ?? token.error);
  process.exit(1);
}

const base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}`;
const headers = { authorization: `Bearer ${token.access_token}`, "content-type": "application/json" };
const api = async (path, init = {}) => {
  const res = await fetch(base + path, { headers, ...init });
  const body = await res.json().catch(() => ({}));
  if (body.error) throw new Error(body.error.message ?? JSON.stringify(body.error));
  return body;
};

const edit = await api("/edits", { method: "POST" });
try {
  const internal = await api(`/edits/${edit.id}/tracks/${FROM}`);
  const releases = internal.releases ?? [];
  const codes = releases.flatMap((r) => r.versionCodes ?? []).map(Number);
  if (!codes.length) throw new Error("Internal testing has no build. Run `pnpm run deploy` first.");
  const code = wanted ? Number(wanted) : Math.max(...codes);
  if (!codes.includes(code)) throw new Error(`Build ${code} is not on internal testing (it has ${codes.join(", ")}).`);
  const source = releases.find((r) => (r.versionCodes ?? []).map(Number).includes(code));

  await api(`/edits/${edit.id}/tracks/${TO}`, {
    method: "PUT",
    body: JSON.stringify({
      track: TO,
      releases: [{
        name: source?.name ?? `build ${code}`,
        versionCodes: [String(code)],
        status: "completed",
        ...(source?.releaseNotes ? { releaseNotes: source.releaseNotes } : {}),
      }],
    }),
  });
  await api(`/edits/${edit.id}:commit`, { method: "POST" });
  console.log(`✓ Build ${code} promoted to closed testing.`);
} catch (e) {
  await fetch(`${base}/edits/${edit.id}`, { method: "DELETE", headers }).catch(() => {});
  console.error(`✗ ${e.message}`);
  process.exit(1);
}

// Read back what Play now holds.
const check = await api("/edits", { method: "POST" });
const { tracks = [] } = await api(`/edits/${check.id}/tracks`);
for (const t of tracks) {
  for (const r of t.releases ?? []) {
    const name = { alpha: "closed testing", internal: "internal testing", production: "production" }[t.track] ?? t.track;
    console.log(`  ${name.padEnd(17)} build ${(r.versionCodes ?? []).join(", ")}  (${r.status})`);
  }
}
await fetch(`${base}/edits/${check.id}`, { method: "DELETE", headers });
console.log("Google may review closed-testing changes first (minutes to hours). Testers then pull to refresh in the Play Store.");
