import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { PrismaClient } from "@arcula/database";
import { parseSnapshot, restore, type RestorePrisma } from "../modules/backup/restore-snapshot";

export interface CliOutput {
  log: (line: string) => void;
  error: (line: string) => void;
}

/**
 * Loads a snapshot into this install's database. Only into an empty install
 * (no account yet): merging two sets of users would mix their data. The
 * command line entry is restore-backup.ts.
 */
export async function restoreBackup(
  file: string | undefined,
  out: CliOutput,
  prisma: PrismaClient = new PrismaClient(),
  encryptionKey: string | undefined = process.env.BACKUP_ENCRYPTION_KEY,
): Promise<number> {
  if (!file) {
    out.error("Usage: node dist/cli/restore-backup.js <arcula-....json.gz[.enc]>");
    return 2;
  }
  try {
    if ((await prisma.user.count()) > 0) {
      out.error(
        "This install already has accounts. Restore into a new, empty install (before setup).",
      );
      return 1;
    }
    const snapshot = parseSnapshot(basename(file), await readFile(file), encryptionKey);
    await restore(prisma as unknown as RestorePrisma, snapshot, out.log);
    out.log("Restore complete. Everyone signs in again with their old password.");
    return 0;
  } finally {
    await prisma.$disconnect();
  }
}
