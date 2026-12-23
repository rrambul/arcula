#!/usr/bin/env node
// Fails when a build or start step could phone home on its own. Arcula promises
// that nothing leaves the server unless the admin turns it on (docs/SELF-HOSTING.md),
// and these tools send usage or version checks by default:
// - the Prisma CLI ("prisma migrate deploy" at every API start) asks
//   checkpoint.prisma.io for updates unless CHECKPOINT_DISABLE is set;
// - Next.js sends build and runtime telemetry unless NEXT_TELEMETRY_DISABLED is set;
// - the Sentry build plugin reports to sentry.io on `next build` unless telemetry is false.
// Each entry is a file and the lines it must hold; for a Dockerfile, the stage too.
import { readFileSync } from "node:fs";

const REQUIRED = [
  { file: "apps/api/Dockerfile", stage: "deps", line: "ENV CHECKPOINT_DISABLE=1" },
  { file: "apps/api/Dockerfile", stage: "builder", line: "ENV CHECKPOINT_DISABLE=1" },
  { file: "apps/api/Dockerfile", stage: "runner", line: "ENV CHECKPOINT_DISABLE=1" },
  { file: "apps/web/Dockerfile", stage: "deps", line: "ENV CHECKPOINT_DISABLE=1" },
  { file: "apps/web/Dockerfile", stage: "builder", line: "ENV CHECKPOINT_DISABLE=1" },
  { file: "apps/api/entrypoint.sh", line: "export CHECKPOINT_DISABLE=1", before: "prisma migrate" },
  { file: "apps/web/Dockerfile", stage: "builder", line: "ENV NEXT_TELEMETRY_DISABLED=1" },
  { file: "apps/web/Dockerfile", stage: "runner", line: "ENV NEXT_TELEMETRY_DISABLED=1" },
  { file: "apps/web/next.config.ts", line: "telemetry: false," },
];

/** The lines of one `FROM ... AS <stage>` block of a Dockerfile. */
function stageLines(lines, stage) {
  const start = lines.findIndex((l) => new RegExp(`^FROM\\s.+\\sAS\\s+${stage}\\s*$`, "i").test(l));
  if (start === -1) return null;
  const next = lines.findIndex((l, i) => i > start && /^FROM\s/i.test(l));
  return lines.slice(start, next === -1 ? undefined : next);
}

const problems = [];
for (const { file, stage, line, before } of REQUIRED) {
  const lines = readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim());
  const scope = stage ? stageLines(lines, stage) : lines;
  if (!scope) {
    problems.push(`${file}: no "${stage}" stage`);
    continue;
  }
  const at = scope.indexOf(line);
  if (at === -1) {
    problems.push(`${file}${stage ? ` (${stage} stage)` : ""}: missing "${line}"`);
    continue;
  }
  if (before) {
    const later = scope.findIndex((l) => !l.startsWith("#") && l.includes(before));
    if (later !== -1 && later < at)
      problems.push(`${file}: "${line}" must come before "${before}"`);
  }
}

if (problems.length > 0) {
  console.error("Telemetry or update checks are not turned off:\n" + problems.join("\n"));
  process.exit(1);
}
console.log(`No telemetry: ${REQUIRED.length} settings in place.`);
