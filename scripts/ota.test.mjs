import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./ota.sh", import.meta.url));

/** Runs `ota.sh publish` with a fake npx that writes down each call. */
function publish({ token, uploadFails = false, easFails = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "ota-"));
  const log = join(dir, "log");
  writeFileSync(log, "");
  writeFileSync(join(dir, "npx"), `#!/bin/bash
echo "$* | org=$SENTRY_ORG project=$SENTRY_PROJECT url=$SENTRY_URL token=$SENTRY_AUTH_TOKEN" >> "${log}"
case "$*" in
  *sentry-expo*) exit ${uploadFails ? 1 : 0} ;;
  *) exit ${easFails ? 1 : 0} ;;
esac
`);
  chmodSync(join(dir, "npx"), 0o755);
  const tokenFile = join(dir, "token.txt");
  if (token) writeFileSync(tokenFile, `${token}\n`);
  const env = { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}`, SENTRY_TOKEN_FILE: tokenFile };
  delete env.SENTRY_AUTH_TOKEN;
  const run = spawnSync("bash", [SCRIPT, "publish", "Fix the apply button"], { env, encoding: "utf8" });
  return { ...run, calls: readFileSync(log, "utf8").trim().split("\n") };
}

test("publish sends the source maps after the update", () => {
  const { status, calls, stdout, stderr } = publish({ token: "secret-token" });
  assert.equal(status, 0);
  assert.match(calls[0], /update --channel production .*--rollout-percentage 10/);
  assert.match(calls[1], /^sentry-expo-upload-sourcemaps dist \| org=talentsouq project=karehan url=https:\/\/de\.sentry\.io\/ token=secret-token$/);
  assert.doesNotMatch(stdout + stderr, /secret-token/);
});

test("without a token, or when the upload fails, the update still counts and we are told", () => {
  for (const options of [{}, { token: "t", uploadFails: true }]) {
    const { status, stdout, stderr } = publish(options);
    assert.equal(status, 0);
    assert.match(stdout, /Published to 10%/);
    assert.match(stderr, /Source maps not sent/);
  }
});

test("nothing is uploaded when the update itself fails", () => {
  const { status, calls } = publish({ token: "t", easFails: true });
  assert.notEqual(status, 0);
  assert.equal(calls.length, 1);
});

test("the help text shows every command", () => {
  const help = spawnSync("bash", [SCRIPT], { encoding: "utf8" }).stdout;
  for (const word of ["publish", "status", "promote", "rollback", "SENTRY_TOKEN_FILE"]) assert.match(help, new RegExp(word));
  execFileSync("bash", ["-n", SCRIPT]);
});
