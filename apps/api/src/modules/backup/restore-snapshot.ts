import { gunzipSync } from "zlib";
import type { BackupTable } from "./backup.service";
import {
  ENCRYPTED_SNAPSHOT_EXTENSION,
  decryptSnapshot,
  parseEncryptionKey,
} from "./snapshot-crypto";

/**
 * Testable core of the restore command (`src/cli/restore-backup.ts`). The
 * command only handles argv, files and the database connection.
 */

/**
 * Insert order respects FK dependencies (parents before children). The spec
 * checks it against every relation in the Prisma schema.
 */
export const RESTORE_ORDER: readonly BackupTable[] = [
  "users",
  "instanceSettings",
  "profiles",
  // Before categories, funds and investments: each can point at its budget.
  "budgetGroups",
  "categories",
  "creditCards",
  "funds",
  "budgetGroupMonthlyTargets",
  "installmentPurchases",
  "investments",
  "investmentMovements",
  // After investments, movements and funds: a linked transaction references the row that wrote it.
  "transactions",
  "purchaseLists",
  "purchaseListItems",
  // After purchaseLists: a planned list's entry references it (purchase_list_id).
  "purchaseWishlistItems",
  "chatThreads",
  "chatMessages",
  "assistantMemories",
];

/** Snapshot table name -> Prisma model delegate name. */
export const DELEGATE: Record<BackupTable, string> = {
  users: "user",
  instanceSettings: "instanceSettings",
  profiles: "profile",
  categories: "category",
  creditCards: "creditCard",
  budgetGroups: "budgetGroup",
  funds: "fund",
  budgetGroupMonthlyTargets: "budgetGroupMonthlyTarget",
  installmentPurchases: "installmentPurchase",
  transactions: "transaction",
  investments: "investment",
  investmentMovements: "investmentMovement",
  purchaseWishlistItems: "purchaseWishlistItem",
  purchaseLists: "purchaseList",
  purchaseListItems: "purchaseListItem",
  chatThreads: "chatThread",
  chatMessages: "chatMessage",
  assistantMemories: "assistantMemory",
};

export interface Snapshot {
  version: number;
  tables: Record<string, Record<string, unknown>[]>;
}

/**
 * Parses a snapshot file body. A `.enc` file is decrypted first with
 * `encryptionKeyRaw` (the `BACKUP_ENCRYPTION_KEY` value); then `.gz` is
 * gunzipped. A plain `.json` is parsed directly.
 */
export function parseSnapshot(
  fileName: string,
  raw: Buffer,
  encryptionKeyRaw?: string | null,
): Snapshot {
  let body = raw;
  let name = fileName;
  if (name.endsWith(ENCRYPTED_SNAPSHOT_EXTENSION)) {
    const key = parseEncryptionKey(encryptionKeyRaw);
    if (!key) {
      throw new Error(
        `${fileName} is encrypted — set BACKUP_ENCRYPTION_KEY to the key it was written with`,
      );
    }
    body = decryptSnapshot(body, key);
    name = name.slice(0, -".enc".length);
  }
  const json = name.endsWith(".gz") ? gunzipSync(body).toString("utf8") : body.toString("utf8");
  return JSON.parse(json) as Snapshot;
}

/** Tables that reference themselves via parentId (a contribution points at its investment or goal). */
const SELF_REFERENCING: ReadonlySet<BackupTable> = new Set<BackupTable>(["investments", "funds"]);

/** Parents (parentId null) must insert first. */
export function sortParentsFirst<T extends { parentId?: unknown }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => Number(a.parentId != null) - Number(b.parentId != null));
}

export interface RestoreDelegate {
  createMany(args: { data: unknown[]; skipDuplicates: boolean }): Promise<{ count: number }>;
}

/** The slice of PrismaClient the restore needs (model delegates by name). */
export type RestorePrisma = Record<string, RestoreDelegate | undefined>;

/**
 * Inserts every table of a snapshot in FK order using
 * `createMany({ skipDuplicates: true })`, so re-runs are safe.
 * Returns per-table `{ inserted, total }` counts.
 */
export async function restore(
  prisma: RestorePrisma,
  snapshot: Snapshot,
  log: (message: string) => void = console.log,
): Promise<Record<BackupTable, { inserted: number; total: number }>> {
  const counts = {} as Record<BackupTable, { inserted: number; total: number }>;
  for (const table of RESTORE_ORDER) {
    let rows = snapshot.tables[table] ?? [];
    if (SELF_REFERENCING.has(table)) {
      rows = sortParentsFirst(rows);
    }
    if (rows.length === 0) {
      counts[table] = { inserted: 0, total: 0 };
      log(`- ${table}: 0`);
      continue;
    }
    const delegate = prisma[DELEGATE[table]];
    if (!delegate) throw new Error(`Missing Prisma delegate for table "${table}"`);
    const result = await delegate.createMany({ data: rows, skipDuplicates: true });
    counts[table] = { inserted: result.count, total: rows.length };
    log(`- ${table}: ${result.count}/${rows.length}`);
  }
  return counts;
}
