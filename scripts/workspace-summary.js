#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const workspacePackages = [
  ".",
  "apps/mobile",
  "apps/admin",
  "packages/shared",
  "supabase/tests",
];

for (const workspace of workspacePackages) {
  const packagePath = path.join(process.cwd(), workspace, "package.json");
  if (!fs.existsSync(packagePath)) continue;

  const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  const scripts = Object.keys(pkg.scripts || {}).sort();
  console.log(`\n${pkg.name || workspace}`);
  console.log(`path: ${workspace}`);
  console.log(`scripts: ${scripts.length ? scripts.join(", ") : "none"}`);
}
