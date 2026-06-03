#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const root = process.cwd();
const ignored = new Set([".git", "node_modules", "coverage", "dist", "build", ".expo", ".next"]);
const missing = [];

function visit(dir) {
  const entries = fs.readdirSync(dir);
  const rel = path.relative(root, dir) || ".";

  if (!fs.existsSync(path.join(dir, "README.md"))) {
    missing.push(rel);
  }

  for (const entry of entries) {
    if (ignored.has(entry)) continue;
    const fullPath = path.join(dir, entry);
    if (fs.statSync(fullPath).isDirectory()) visit(fullPath);
  }
}

visit(root);

if (missing.length > 0) {
  console.error("Folders missing README.md:");
  for (const dir of missing) console.error(`- ${dir}`);
  process.exit(1);
}

console.log("Every tracked project folder has a README.md.");
