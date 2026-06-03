#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const checks = [
  {
    file: "apps/mobile/.env.example",
    key: "EXPO_PUBLIC_SUPABASE_URL",
  },
  {
    file: "apps/mobile/.env.example",
    key: "EXPO_PUBLIC_SUPABASE_ANON_KEY",
  },
];

const failures = [];

for (const check of checks) {
  const filePath = path.join(process.cwd(), check.file);
  if (!fs.existsSync(filePath)) {
    failures.push(`${check.file} is missing`);
    continue;
  }

  const content = fs.readFileSync(filePath, "utf8");
  const hasKey = content.split(/\r?\n/).some((line) => line.startsWith(`${check.key}=`));
  if (!hasKey) failures.push(`${check.file} is missing ${check.key}`);
}

if (failures.length > 0) {
  console.error("Environment example check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Environment example files contain the expected keys.");
