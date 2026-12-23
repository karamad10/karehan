// Run: node --test scripts/db-size.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./db-size.sh", import.meta.url));

/** Runs the script with a stand-in for curl: nothing reaches Supabase. */
function run(answer) {
  const dir = mkdtempSync(join(tmpdir(), "db-size-"));
  const log = join(dir, "calls");
  writeFileSync(log, "");
  writeFileSync(join(dir, "curl"), `#!/bin/sh
echo "$@" >> "${log}"
case "$*" in
  *PATCH*) ;;
  */billing/addons*) echo '{"selected_addons":[],"available_addons":[{"type":"compute_instance","variants":[]}]}' ;;
  */api-keys*) echo '[{"name":"service_role","api_key":"k"}]' ;;
  *) exit 22 ;; # the metrics page of an overloaded database
esac
`);
  chmodSync(join(dir, "curl"), 0o755);
  const out = spawnSync("bash", [SCRIPT, "set", "large"], {
    input: `${answer}\n`, encoding: "utf8",
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, SUPABASE_ACCESS_TOKEN: "test" },
  });
  return { ...out, calls: readFileSync(log, "utf8") };
}

test("an overloaded database that gives no reading can still be made bigger", () => {
  const r = run("yes");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Load: no reading/);
  assert.match(r.calls, /PATCH.*ci_large/);
});

test("anything but yes changes nothing", () => {
  const r = run("no");
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.calls, /PATCH/);
});
