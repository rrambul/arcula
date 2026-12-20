#!/usr/bin/env node
// Fails when a non-data source file is longer than 300 lines (CLAUDE.md: "Size
// is a signal"). Tests, test utilities and type declarations are not counted.
//
// EXEMPT files are data, not logic. OVERSIZE files predate the check: each may
// not grow past its recorded length, and should come off the list when split
// (docs/SELF-HOSTING-ROADMAP.md, Phase 0 B2). Every entry carries its reason.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const LIMIT = 300;

const EXEMPT = {
  "apps/web/src/features/guides/guide-content.ts": "data: the guide copy in two languages",
  "apps/api/src/modules/chat/application/proposals/action-registry.ts":
    "data: one entry per assistant action, each with its preview (exempt in CLAUDE.md)",
  "packages/shared-types/src/entities.ts":
    "data: the entity type declarations (exempt in CLAUDE.md)",
};

const OVERSIZE = {
  "apps/web/src/features/installments/components/installment-form-dialog.tsx": 393,
  "apps/api/src/modules/allowance/application/queries/get-monthly-allowance.use-case.ts": 383,
  "apps/web/src/features/transactions/lib/monthly-report-pdf.ts": 375,
  "apps/web/src/app/(dashboard)/page.tsx": 333,
  "apps/web/src/features/import/lib/import-wizard.ts": 332,
  "apps/web/src/features/guides/tour/tour-overlay.tsx": 329,
  "apps/web/src/features/investments/components/movement-form-dialog.tsx": 318,
  "apps/api/src/infrastructure/ledger/linked-transactions.service.ts": 315,
  "apps/web/src/features/transactions/components/transaction-form-dialog.tsx": 305,
  "apps/web/src/features/budget-groups/components/budget-group-form-dialog.tsx": 303,
};

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "apps/*/src/**", "packages/*/src/**"],
  { encoding: "utf8" },
)
  .split("\n")
  .filter((f) => /\.(ts|tsx)$/.test(f))
  .filter((f) => !/\.(test|spec)\.tsx?$|\.d\.ts$|\/test-utils\//.test(f));

const problems = [];
for (const file of files) {
  if (file in EXEMPT) continue;
  let lines;
  try {
    lines = readFileSync(file, "utf8").split("\n").length - 1;
  } catch {
    continue; // deleted in the working tree
  }
  const ceiling = OVERSIZE[file] ?? LIMIT;
  if (lines > ceiling) {
    problems.push(
      file in OVERSIZE
        ? `${file}: ${lines} lines, more than its recorded ${ceiling}. Split it instead of growing it.`
        : `${file}: ${lines} lines (limit ${LIMIT}). Split it into parts (CLAUDE.md, "File and component organization").`,
    );
  }
}
for (const [file, ceiling] of Object.entries(OVERSIZE)) {
  try {
    const lines = readFileSync(file, "utf8").split("\n").length - 1;
    if (lines <= LIMIT) {
      problems.push(
        `${file}: now ${lines} lines. Remove it from OVERSIZE in scripts/check-file-size.mjs.`,
      );
    } else if (lines < ceiling) {
      problems.push(
        `${file}: now ${lines} lines. Lower its OVERSIZE entry from ${ceiling} to ${lines}.`,
      );
    }
  } catch {
    problems.push(`${file}: gone. Remove it from OVERSIZE in scripts/check-file-size.mjs.`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`File size: ${files.length} source files checked, none over the limit.`);
