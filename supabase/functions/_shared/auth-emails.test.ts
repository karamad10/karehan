import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

/**
 * The sign-in emails. On 22 Dec a password reset landed in Gmail's spam folder:
 * production was sending Supabase's bare default text, which never says who it
 * is from. scripts/push-auth-emails.mjs sends these files to production.
 */
const root = new URL("../../", import.meta.url);
const config = readFileSync(new URL("config.toml", root), "utf8");
const files = readdirSync(new URL("templates/", root)).filter((f) => f.endsWith(".html"));
const read = (f: string) => readFileSync(new URL(`templates/${f}`, root), "utf8");

test("every template is in use, and every subject names TalentSouq", () => {
  assert.ok(files.length >= 6);
  for (const f of files) {
    const at = config.indexOf(`content_path = "./supabase/templates/${f}"`);
    assert.ok(at > 0, `${f} is not used in config.toml`);
    const subject = config.slice(0, at).match(/subject = "([^"]+)"\s*$/)?.[1];
    assert.match(subject ?? "", /TalentSouq/, `${f}: subject`);
    assert.match(read(f), /TalentSouq/, `${f}: body`);
  }
});

test("no outside resources: spam filters count them against us", () => {
  for (const f of files) assert.doesNotMatch(read(f), /@import|<img|<script|<link/i, f);
});

test("the reset email states the real lifetime of its link", () => {
  const minutes = Number(config.match(/^otp_expiry = (\d+)/m)?.[1]) / 60;
  const stated = [...read("recovery.html").matchAll(/(\d+) minutes/g)].map((m) => Number(m[1]));
  assert.ok(stated.length > 0);
  for (const n of stated) assert.equal(n, minutes);
});
