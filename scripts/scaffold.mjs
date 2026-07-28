#!/usr/bin/env node

import { cp, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args.length !== 1 || args[0].startsWith("-")) {
  console.error("Usage: node scaffold.mjs <output-directory>");
  process.exit(2);
}

const skillDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const starterDir = path.join(skillDir, "assets", "starter");
const targetDir = path.resolve(args[0]);

await mkdir(targetDir, { recursive: true });
const existing = await readdir(targetDir);
if (existing.length > 0) {
  console.error(`Refusing to overwrite non-empty directory: ${targetDir}`);
  process.exit(1);
}

const starterStat = await stat(starterDir).catch(() => null);
if (!starterStat?.isDirectory()) {
  console.error(`Starter assets are missing: ${starterDir}`);
  process.exit(1);
}

const starterEntries = await readdir(starterDir);
for (const entry of starterEntries) {
  await cp(path.join(starterDir, entry), path.join(targetDir, entry), {
    recursive: true,
    force: false,
    errorOnExist: true
  });
}

console.log(`Created interactive recap project: ${targetDir}`);
console.log("Edit content.json for content.");
console.log("Edit site.config.json for visualTheme and colorScheme.");
console.log(`Build with: node ${path.join(skillDir, "scripts", "build.mjs")} --project ${targetDir}`);
