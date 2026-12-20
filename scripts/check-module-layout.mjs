#!/usr/bin/env node
// Checks the API module layout (CLAUDE.md, "Backend (NestJS)"):
// - a full-DDD module (it has domain/) also has application/, infrastructure/
//   and presentation/;
// - any other module is application + presentation (or presentation alone, for
//   a status endpoint), and never grows a domain/ by half.
// FLAT modules are operational jobs, not domains; each carries its reason.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = "apps/api/src/modules";
const FLAT = {
  backup: "an operational job (snapshot, storage targets, restore), not a domain",
};

const dirs = (path) => readdirSync(path).filter((name) => statSync(join(path, name)).isDirectory());
const problems = [];

for (const mod of dirs(ROOT)) {
  if (mod in FLAT) continue;
  const layers = new Set(dirs(join(ROOT, mod)));
  if (layers.has("domain")) {
    for (const layer of ["application", "infrastructure", "presentation"]) {
      if (!layers.has(layer)) problems.push(`${mod}: has domain/ but no ${layer}/`);
    }
  } else if (!layers.has("presentation")) {
    problems.push(
      `${mod}: no presentation/ (a module without a domain is application + presentation)`,
    );
  }
  for (const layer of layers) {
    if (!["domain", "application", "infrastructure", "presentation"].includes(layer)) {
      problems.push(
        `${mod}: unexpected folder ${layer}/ (layers are domain, application, infrastructure, presentation)`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Module layout: ${dirs(ROOT).length} modules checked.`);
