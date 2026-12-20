import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { PrismaClient } from "@arcula/database";
import { parseSnapshot, restore, type RestorePrisma } from "../modules/backup/restore-snapshot";
import { SETUP_LOCK_KEY } from "../modules/auth/infrastructure/repositories/prisma-user.repository";

/** A large snapshot takes a while to insert; this bounds the one transaction. */
const RESTORE_TIMEOUT_MS = 30 * 60_000;

class AccountsExistError extends Error {}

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
    const snapshot = parseSnapshot(basename(file), await readFile(file), encryptionKey);
    // One transaction under the setup lock: a first-run setup cannot slip in
    // between the "no accounts" check and the restored users, and a failed
    // restore leaves the install empty instead of half-filled.
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK_KEY})`;
        if ((await tx.user.count()) > 0) throw new AccountsExistError();
        await restore(tx as unknown as RestorePrisma, snapshot, out.log);
      },
      { timeout: RESTORE_TIMEOUT_MS },
    );
    out.log("Restore complete. Everyone signs in again with their old password.");
    return 0;
  } catch (error) {
    if (!(error instanceof AccountsExistError)) throw error;
    out.error(
      "This install already has accounts. Restore into a new, empty install (before setup).",
    );
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}
