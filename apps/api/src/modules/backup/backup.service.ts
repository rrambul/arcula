import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Cron } from "@nestjs/schedule";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { gzipSync } from "zlib";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import {
  ENCRYPTED_SNAPSHOT_EXTENSION,
  PLAIN_SNAPSHOT_EXTENSION,
  encryptSnapshot,
  isSnapshotName,
  parseEncryptionKey,
} from "./snapshot-crypto";

const BUCKET = "db-backups";
const PREFIX = "snapshots";
const RETENTION = 30;

/**
 * Every table included in a snapshot. `dumpAll()`'s return type is keyed by this
 * list, so adding/removing a table without updating the dump is a compile error.
 * The restore script (`restore-snapshot.ts`) checks itself against this list.
 *
 * `proposed_actions` is deliberately absent: its rows are transient queued
 * writes, not user data. So are `google_drive_connections` and
 * `drive_month_sheets`: a snapshot must not carry a Google credential, and
 * after a restore the user connects again and the sync starts a new folder.
 */
export const BACKUP_TABLES = [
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
  "feedback",
  "chatThreads",
  "chatMessages",
  "assistantMemories",
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export interface SnapshotResult {
  path: string;
  sizeBytes: number;
  encrypted: boolean;
  tableCounts: Record<string, number>;
}

export interface SnapshotOptions {
  /**
   * Whether to delete snapshots beyond the retention window after uploading.
   * The daily cron prunes; an on-demand run never does, so a manual trigger can
   * only add snapshots, never remove them.
   */
  prune?: boolean;
}

/**
 * Zero-setup logical backup: dumps every table to a compressed JSON snapshot and
 * uploads it to a private Supabase Storage bucket, using the service-role key the
 * API already has. Runs daily and can be triggered on demand.
 *
 * With `BACKUP_ENCRYPTION_KEY` set the gzip is encrypted (AES-256-GCM, see
 * `snapshot-crypto.ts`) and uploaded as `.json.gz.enc`.
 *
 * NOTE: the snapshot lives in the same Supabase project as the database, so it
 * protects against app bugs, bad migrations and accidental deletes (restore from
 * a snapshot) — but not against loss of the whole Supabase project. For true
 * off-site DR, add an external destination (see docs/BACKUP.md).
 */
@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly supabase: SupabaseClient | null;
  private readonly encryptionKey: Buffer | null;
  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const url = this.config.get<string>("SUPABASE_URL");
    const key = this.config.get<string>("SUPABASE_SERVICE_ROLE_KEY");
    this.supabase = url && key ? createClient(url, key) : null;
    // Throws on a malformed key: failing to boot beats silently uploading
    // plaintext when the operator asked for encryption.
    this.encryptionKey = parseEncryptionKey(this.config.get<string>("BACKUP_ENCRYPTION_KEY"));
  }

  @Cron("0 5 * * *") // daily at 05:00 UTC
  async handleCron(): Promise<void> {
    try {
      const result = await this.createSnapshot({ prune: true });
      if (result) {
        this.logger.log(`DB snapshot uploaded: ${result.path} (${result.sizeBytes} bytes)`);
      }
    } catch (error) {
      this.logger.error(`DB snapshot failed: ${(error as Error).message}`);
    }
  }

  async createSnapshot(options: SnapshotOptions = {}): Promise<SnapshotResult | null> {
    if (!this.supabase) {
      this.logger.warn("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — skipping DB snapshot.");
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
      const path = `${PREFIX}/arcula-${stamp}${extension}`;

      await this.ensureBucket(this.supabase);
      const { error } = await this.supabase.storage.from(BUCKET).upload(path, body, {
        contentType: encrypted ? "application/octet-stream" : "application/gzip",
        upsert: false,
      });
      if (error) throw new Error(`Storage upload failed: ${error.message}`);

      if (options.prune) await this.prune(this.supabase);
      return { path, sizeBytes: body.length, encrypted, tableCounts };
    } finally {
      this.running = false;
    }
  }

  /** One consistent read of every table (single DB transaction). */
  private async dumpAll(): Promise<Record<BackupTable, unknown[]>> {
    const [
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
      feedback,
      chatThreads,
      chatMessages,
      assistantMemories,
    ] = await this.prisma.$transaction([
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
      this.prisma.feedback.findMany(),
      this.prisma.chatThread.findMany(),
      this.prisma.chatMessage.findMany(),
      this.prisma.assistantMemory.findMany(),
    ]);
    return {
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
      feedback,
      chatThreads,
      chatMessages,
      assistantMemories,
    };
  }

  private async ensureBucket(supabase: SupabaseClient): Promise<void> {
    const { error } = await supabase.storage.createBucket(BUCKET, { public: false });
    // A bucket that already exists is the normal case — only surface anything else.
    if (error && !/exist/i.test(error.message)) {
      this.logger.warn(`createBucket warning: ${error.message}`);
    }
  }

  private async prune(supabase: SupabaseClient): Promise<void> {
    // Typed as two separate nullables rather than the client's either/or union, so
    // the guard also covers an answer with neither data nor an error.
    const { data, error }: { data: { name: string }[] | null; error: unknown } =
      await supabase.storage.from(BUCKET).list(PREFIX, {
        limit: 1000,
        sortBy: { column: "name", order: "asc" },
      });
    if (error || !data) return;
    const files = data.filter((f) => isSnapshotName(f.name));
    if (files.length <= RETENTION) return;
    const toRemove = files.slice(0, files.length - RETENTION).map((f) => `${PREFIX}/${f.name}`);
    await supabase.storage.from(BUCKET).remove(toRemove);
    this.logger.log(`Pruned ${toRemove.length} old snapshot(s).`);
  }
}
