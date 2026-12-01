#!/usr/bin/env node
// Refresh ./openapi.json from the live API (1 call).
//   node scripts/sync-spec.mjs          write the file if it changed
//   node scripts/sync-spec.mjs --check  exit 1 if the copy is out of date (writes nothing)
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SPEC_URL = "https://way2quran.com/api/public/v1/openapi.json";
const target = fileURLToPath(new URL("../openapi.json", import.meta.url));
const checkOnly = process.argv.includes("--check");

const res = await fetch(SPEC_URL, { headers: { Accept: "application/json" } });
if (!res.ok) {
  console.error(`GET ${SPEC_URL} failed: HTTP ${res.status} (request id ${res.headers.get("X-Request-Id") ?? "n/a"})`);
  process.exit(1);
}

let spec;
try {
  spec = await res.json();
} catch {
  console.error("The answer was not JSON.");
  process.exit(1);
}
if (typeof spec.openapi !== "string" || !spec.paths) {
  console.error("The answer does not look like an OpenAPI document.");
  process.exit(1);
}

const next = JSON.stringify(spec, null, 2) + "\n";
const current = await readFile(target, "utf8").catch(() => "");

if (current === next) {
  console.log(`openapi.json is up to date (OpenAPI ${spec.openapi}, API ${spec.info?.version}).`);
} else if (checkOnly) {
  console.error("openapi.json is out of date. Run: npm run sync-spec");
  process.exit(1);
} else {
  await writeFile(target, next);
  console.log(`openapi.json updated (OpenAPI ${spec.openapi}, API ${spec.info?.version}).`);
}
