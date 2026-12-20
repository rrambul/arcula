/**
 * Restore a Arcula JSON snapshot (produced by BackupService) into a database.
 *
 * Usage:
 *   DATABASE_URL=<target-direct-url> npx tsx apps/api/scripts/restore-snapshot.ts ./arcula-<stamp>.json.gz
 *
 * An encrypted snapshot (`.json.gz.enc`) also needs BACKUP_ENCRYPTION_KEY set
 * to the key it was written with.
 *
 * Restore into an EMPTY database (ideally a fresh Supabase project, whose roles
 * and extensions the schema expects). Tables are inserted in foreign-key order;
 * `createMany({ skipDuplicates: true })` makes re-runs safe. Prisma accepts the
 * snapshot's Decimal-as-string and ISO-date values directly.
 *
 * All restore logic lives in src/modules/backup/restore-snapshot.ts (unit-tested);
 * this file is only the CLI wiring.
 */
import { readFileSync } from "fs";
import { PrismaClient } from "@arcula/database";
import { parseSnapshot, restore, type RestorePrisma } from "../src/modules/backup/restore-snapshot";

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: restore-snapshot.ts <snapshot.json[.gz]>");
    process.exit(1);
  }

  const snapshot = parseSnapshot(file, readFileSync(file), process.env.BACKUP_ENCRYPTION_KEY);

  const prisma = new PrismaClient();
  try {
    await restore(prisma as unknown as RestorePrisma, snapshot);
    console.log("Restore complete.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
