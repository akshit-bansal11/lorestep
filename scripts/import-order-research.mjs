#!/usr/bin/env node

// Folds research rows (one JSON array per area, in a directory) into src/data/screen.json and writes
// their source links to docs/order-sources.md. Rows already present are matched by title, season
// and episodes and only gain their recommended / impact judgement; whole-season rows that a split
// replaces are dropped. Sources stay out of screen.json. Run order-id matching again afterwards, then
// reseed. Needs Node with type stripping (22.18+), because the importer is TypeScript.
//
// Usage: node scripts/import-order-research.mjs <research-dir>

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { importResearch, renderSources } from "../src/utils/canon/import-research.ts";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: node scripts/import-order-research.mjs <research-dir>");
  process.exit(1);
}

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const SCREEN = path("../src/data/screen.json");
const SOURCES = path("../docs/order-sources.md");

const franchises = JSON.parse(readFileSync(SCREEN, "utf8"));
const rows = readdirSync(dir)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .flatMap((file) => JSON.parse(readFileSync(join(dir, file), "utf8")));

const result = importResearch(franchises, rows);
writeFileSync(SCREEN, `${JSON.stringify(franchises, null, 2)}\n`);
writeFileSync(SOURCES, renderSources(result.sources));
console.log(`${result.added} added · ${result.merged} merged · ${result.replaced} replaced`);
