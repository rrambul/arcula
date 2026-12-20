import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Cron } from "@nestjs/schedule";
import { randomBytes } from "crypto";
import { gzipSync } from "zlib";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import {
  ENCRYPTED_SNAPSHOT_EXTENSION,
  PLAIN_SNAPSHOT_EXTENSION,
  encryptSnapshot,
  parseEncryptionKey,
} from "./snapshot-crypto";
import { parseRetention, targetsFromEnv, type BackupTarget } from "./backup-storage";

/**
 * Every table included in a snapshot. `dumpAll()`'s return type is keyed by this
 * list, so adding/removing a table without updating the dump is a compile error.
 * The restore (`restore-snapshot.ts`) checks itself against this list.
 *
 * `users` is in it, password hashes included, so a restore brings the logins
 * back: set BACKUP_ENCRYPTION_KEY. Left out on purpose: sessions, reset links
 * and invites (short-lived; after a restore everyone signs in again), and
 * `proposed_actions` (queued writes, not user data). So are
 * `google_drive_connections` and `drive_month_sheets`: a snapshot must not
 * carry a Google credential, and after a restore the user connects again and
 * the sync starts a new folder.
 */
export const BACKUP_TABLES = [
  "users",
  "instanceSettings",
  "profiles",
  "categories",
  "budgetGroups",
  "budgetGroupMonthlyTargets",
  "creditCards",
  "funds",
  "transactions",
  "installmentPurchases",
  "investments",
  "investmentMovements",
  "purchaseWishlistItems",
  "purchaseLists",
  "purchaseListItems",
  "chatThreads",
  "chatMessages",
  "assistantMemories",
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export interface SnapshotResult {
  /** Where each target stored the file. */
  paths: string[];
  sizeBytes: number;
  encrypted: boolean;
  tableCounts: Record<string, number>;
}

export interface SnapshotOptions {
  /**
   * Whether to delete snapshots beyond the retention window after writing.
   * The daily cron prunes; an on-demand run never does, so a manual trigger can
   * only add snapshots, never remove them.
   */
  prune?: boolean;
}

/**
 * Logical backup: dumps every table to a compressed JSON snapshot and writes it
 * to each configured target (a local folder, an S3-compatible bucket, or
 * both). Runs daily and can be triggered on demand by an admin.
 *
 * With `BACKUP_ENCRYPTION_KEY` set the gzip is encrypted (AES-256-GCM, see
 * `snapshot-crypto.ts`) and written as `.json.gz.enc`.
 *
 * A local folder on the same disk as the database protects against app bugs,
 * bad migrations and accidental deletes, but not against losing the disk: add
 * an S3 target for that (see docs/BACKUP.md).
 */
@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly targets: BackupTarget[];
  private readonly retention: number;
  private readonly encryptionKey: Buffer | null;
  private running = false;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const get = (key: string) => config.get<string>(key);
    this.targets = targetsFromEnv(get);
    this.retention = parseRetention(get("BACKUP_RETENTION"));
    // Throws on a malformed key: failing to boot beats silently writing
    // plaintext when the operator asked for encryption.
    this.encryptionKey = parseEncryptionKey(get("BACKUP_ENCRYPTION_KEY"));
  }

  @Cron("0 5 * * *") // daily at 05:00 UTC
  async handleCron(): Promise<void> {
    try {
      const result = await this.createSnapshot({ prune: true });
      if (result) {
        this.logger.log(
          `DB snapshot written: ${result.paths.join(", ")} (${result.sizeBytes} bytes)`,
        );
      }
    } catch (error) {
      this.logger.error(`DB snapshot failed: ${(error as Error).message}`);
    }
  }

  async createSnapshot(options: SnapshotOptions = {}): Promise<SnapshotResult | null> {
    if (this.targets.length === 0) {
      this.logger.warn(
        "No backup target is set (BACKUP_DIR or BACKUP_S3_*): skipping DB snapshot.",
      );
      return null;
    }
    if (this.running) {
      this.logger.warn("A snapshot is already running — skipping this trigger.");
      return null;
    }
    this.running = true;
    try {
      const tables = await this.dumpAll();
      const tableCounts = Object.fromEntries(
        Object.entries(tables).map(([name, rows]) => [name, rows.length]),
      );

      // Prisma serializes Decimal → string and Date → ISO via JSON.stringify.
      const json = JSON.stringify({ version: 1, tables });
      const gz = gzipSync(Buffer.from(json, "utf8"));
      const encrypted = this.encryptionKey !== null;
      const body = encrypted ? encryptSnapshot(gz, this.encryptionKey) : gz;

      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const extension = encrypted ? ENCRYPTED_SNAPSHOT_EXTENSION : PLAIN_SNAPSHOT_EXTENSION;
      // The suffix keeps two snapshots in the same millisecond apart; names still sort by time.
      const fileName = `arcula-${stamp}-${randomBytes(3).toString("hex")}${extension}`;

      // Every target gets its copy even when another one fails; the run fails if any did.
      const paths: string[] = [];
      const failures: string[] = [];
      for (const target of this.targets) {
        try {
          paths.push(await target.write(fileName, body));
          if (options.prune) await this.prune(target);
        } catch (error) {
          failures.push(`${target.name}: ${(error as Error).message}`);
        }
      }
      if (failures.length > 0) throw new Error(`Snapshot write failed (${failures.join("; ")})`);
      return { paths, sizeBytes: body.length, encrypted, tableCounts };
    } finally {
      this.running = false;
    }
  }

  /** One consistent read of every table (single DB transaction). */
  private async dumpAll(): Promise<Record<BackupTable, unknown[]>> {
    const [
      users,
      instanceSettings,
      profiles,
      categories,
      budgetGroups,
      budgetGroupMonthlyTargets,
      creditCards,
      funds,
      transactions,
      installmentPurchases,
      investments,
      investmentMovements,
      purchaseWishlistItems,
      purchaseLists,
      purchaseListItems,
      chatThreads,
      chatMessages,
      assistantMemories,
    ] = await this.prisma.$transaction([
      this.prisma.user.findMany(),
      this.prisma.instanceSettings.findMany(),
      this.prisma.profile.findMany(),
      this.prisma.category.findMany(),
      this.prisma.budgetGroup.findMany(),
      this.prisma.budgetGroupMonthlyTarget.findMany(),
      this.prisma.creditCard.findMany(),
      this.prisma.fund.findMany(),
      this.prisma.transaction.findMany(),
      this.prisma.installmentPurchase.findMany(),
      this.prisma.investment.findMany(),
      this.prisma.investmentMovement.findMany(),
      this.prisma.purchaseWishlistItem.findMany(),
      this.prisma.purchaseList.findMany(),
      this.prisma.purchaseListItem.findMany(),
      this.prisma.chatThread.findMany(),
      this.prisma.chatMessage.findMany(),
      this.prisma.assistantMemory.findMany(),
    ]);
    return {
      users,
      instanceSettings,
      profiles,
      categories,
      budgetGroups,
      budgetGroupMonthlyTargets,
      creditCards,
      funds,
      transactions,
      installmentPurchases,
      investments,
      investmentMovements,
      purchaseWishlistItems,
      purchaseLists,
      purchaseListItems,
      chatThreads,
      chatMessages,
      assistantMemories,
    };
  }

  private async prune(target: BackupTarget): Promise<void> {
    const files = await target.list();
    if (files.length <= this.retention) return;
    const toRemove = files.slice(0, files.length - this.retention);
    await target.remove(toRemove);
    this.logger.log(`Pruned ${toRemove.length} old snapshot(s) from ${target.name}.`);
  }
}
