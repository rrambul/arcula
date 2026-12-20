import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { GoogleDriveSyncResult } from "@arcula/shared-types";
import {
  DRIVE_CONNECTION_REPOSITORY,
  type IDriveConnectionRepository,
} from "../../domain/repositories/drive-connection.repository.interface";
import {
  DRIVE_MONTH_SHEET_REPOSITORY,
  type IDriveMonthSheetRepository,
} from "../../domain/repositories/drive-month-sheet.repository.interface";
import {
  DRIVE_SHEET_DAO,
  type IDriveSheetDao,
  type MonthFingerprintSource,
} from "../daos/drive-sheet.dao.interface";
import {
  GOOGLE_DRIVE_GATEWAY,
  GoogleAccessRevokedError,
  GoogleFileNotFoundError,
  GoogleRateLimitError,
  type IGoogleDriveGateway,
} from "../../domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS, type IDriveSecrets } from "../../domain/services/drive-secrets.interface";
import type { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";
import { assertDriveAvailable } from "../drive-status";
import {
  DRIVE_FOLDER_NAME,
  buildMonthSheet,
  currentMonthAt,
  monthsToSync,
  spreadsheetName,
} from "../month-sheet";

/**
 * Months written per run. Each costs one or two Google calls, which keeps a
 * run well under the Sheets per-user write quota (60 a minute); the rest
 * wait for the next run.
 */
export const MAX_MONTHS_PER_RUN = 12;

/**
 * A run stops starting new months after this long. With each Google request
 * capped at 20 seconds, a run always ends well inside SYNC_LOCK_MS.
 */
export const RUN_BUDGET_MS = 5 * 60_000;

/**
 * How long a sync holds the user. Longer than any run takes (see
 * RUN_BUDGET_MS), short enough that a crashed run frees the user soon.
 */
export const SYNC_LOCK_MS = 15 * 60_000;

const MAX_ERROR_LENGTH = 300;

const REVOKED_MESSAGE = "Google refused the stored access. Connect Google Drive again.";

/** What a run found to do, worked out before it takes the lock. */
interface SyncPlan {
  fingerprints: MonthFingerprintSource[];
  spreadsheetIds: Map<string, string>;
  due: { month: string; fingerprint: string }[];
  currentMonth: string;
}

/** Which month to write, and where. */
interface MonthTarget {
  connection: DriveConnectionEntity;
  accessToken: string;
  folderId: string;
  month: string;
  fingerprint: string;
  now: Date;
}

/**
 * Writes every month whose rows changed since its last sync into its own
 * spreadsheet, one way: the app is the source and the sheets are rewritten
 * whole, so edits made in Sheets are overwritten.
 */
@Injectable()
export class SyncDriveUseCase {
  constructor(
    @Inject(DRIVE_CONNECTION_REPOSITORY)
    private readonly connections: IDriveConnectionRepository,
    @Inject(DRIVE_MONTH_SHEET_REPOSITORY)
    private readonly monthSheets: IDriveMonthSheetRepository,
    @Inject(DRIVE_SHEET_DAO)
    private readonly dao: IDriveSheetDao,
    @Inject(GOOGLE_DRIVE_GATEWAY)
    private readonly gateway: IGoogleDriveGateway,
    @Inject(DRIVE_SECRETS)
    private readonly secrets: IDriveSecrets,
  ) {}

  async execute(userId: string, now: Date): Promise<GoogleDriveSyncResult> {
    assertDriveAvailable(this.gateway, this.secrets);
    const connection = await this.connections.findByUserId(userId);
    if (!connection) throw new NotFoundException("Google Drive is not connected");
    if (connection.status === "REVOKED") throw new ConflictException(REVOKED_MESSAGE);

    // Nothing changed: no lock, no Google call and no write. The cron asks
    // every 10 minutes for every user, and this is its usual answer.
    const plan = await this.plan(connection, now);
    if (plan.due.length === 0) return { synced: 0, remaining: 0 };

    const lockUntil = new Date(now.getTime() + SYNC_LOCK_MS);
    if (!(await this.connections.claimSync(userId, now, lockUntil))) {
      throw new ConflictException("A Google Drive sync is already running");
    }
    try {
      return await this.sync(connection, plan, now);
    } finally {
      await this.connections.releaseSync(userId, lockUntil);
    }
  }

  /**
   * Fingerprints are read before the rows: a change that lands in between
   * leaves a stale fingerprint, which only makes the next run write the month
   * again.
   */
  private async plan(connection: DriveConnectionEntity, now: Date): Promise<SyncPlan> {
    const [fingerprints, sheets] = await Promise.all([
      this.dao.getMonthFingerprints(connection.userId),
      this.monthSheets.findAllByConnectionId(connection.id),
    ]);
    const currentMonth = currentMonthAt(now);
    const due = monthsToSync({
      fingerprints,
      synced: new Map(sheets.map((s) => [s.month, s.fingerprint])),
      locale: connection.locale,
      currentMonth,
    });
    return {
      fingerprints,
      spreadsheetIds: new Map(sheets.map((s) => [s.month, s.spreadsheetId])),
      due,
      currentMonth,
    };
  }

  // The bookkeeping goes through `record` on this connection's id, which does
  // nothing once the user has disconnected or connected another account.
  private async sync(
    connection: DriveConnectionEntity,
    plan: SyncPlan,
    now: Date,
  ): Promise<GoogleDriveSyncResult> {
    const { spreadsheetIds } = plan;
    let { due } = plan;
    const startedAt = Date.now();
    let done = 0;
    let failure: string | null = null;
    let rateLimited = false;

    try {
      const refreshToken = await this.connections.findRefreshToken(connection.id);
      // Null when the key that encrypted it changed: only connecting again helps.
      if (!refreshToken) throw new GoogleAccessRevokedError();
      const accessToken = await this.gateway.getAccessToken(refreshToken);

      const folderId = await this.gateway.ensureFolder(
        accessToken,
        connection.folderId,
        DRIVE_FOLDER_NAME,
      );
      if (folderId !== connection.folderId) {
        if (connection.folderId !== null) {
          // The folder was deleted or trashed, and the sheets in it with it:
          // every month is written again into the new one.
          await this.monthSheets.deleteAllByConnectionId(connection.id);
          spreadsheetIds.clear();
          due = monthsToSync({
            fingerprints: plan.fingerprints,
            synced: new Map(),
            locale: connection.locale,
            currentMonth: plan.currentMonth,
          });
        }
        await this.connections.record(connection.id, { folderId });
      }

      const batch = due.slice(0, MAX_MONTHS_PER_RUN);
      if (batch.some(({ month }) => spreadsheetIds.has(month))) {
        // A trashed spreadsheet still takes writes, which would land where
        // the user can't see them: such a month gets a new one.
        const trashed = await this.gateway.listTrashedSpreadsheets(accessToken);
        for (const [month, id] of spreadsheetIds) if (trashed.has(id)) spreadsheetIds.delete(month);
      }

      for (const { month, fingerprint } of batch) {
        if (Date.now() - startedAt > RUN_BUDGET_MS) break;
        try {
          await this.writeMonth(
            { connection, accessToken, folderId, month, fingerprint, now },
            spreadsheetIds.get(month),
          );
          done += 1;
        } catch (error) {
          if (error instanceof GoogleAccessRevokedError || error instanceof GoogleRateLimitError)
            throw error;
          // One month that keeps failing must not hold the others back: it
          // stays due, and the rest are written.
          failure ??= `${month}: ${(error as Error).message}`;
        }
      }
    } catch (error) {
      if (error instanceof GoogleAccessRevokedError) {
        await this.connections.record(connection.id, {
          status: "REVOKED",
          lastError: error.message,
        });
        throw new ConflictException(REVOKED_MESSAGE);
      }
      // Rate limited: what was written stays written, the rest waits for the next run.
      if (error instanceof GoogleRateLimitError) rateLimited = true;
      else failure ??= (error as Error).message;
    }

    if (failure) {
      const message = failure.slice(0, MAX_ERROR_LENGTH);
      await this.connections.record(connection.id, {
        lastError: message,
        ...(done > 0 ? { lastSyncedAt: now } : {}),
      });
      throw new BadGatewayException(`Google Drive sync failed: ${message}`);
    }

    // A run Google stopped before it wrote anything did not sync: the last
    // sync time stays where it was.
    if (!(rateLimited && done === 0)) {
      await this.connections.record(connection.id, { lastSyncedAt: now, lastError: null });
    }
    return { synced: done, remaining: due.length - done };
  }

  private async writeMonth(target: MonthTarget, existingId: string | undefined): Promise<void> {
    const rows = await this.dao.getMonthRows(target.connection.userId, target.month);
    const content = buildMonthSheet(rows, target.connection.locale);

    let spreadsheetId = existingId ?? (await this.createSpreadsheet(target));
    try {
      await this.gateway.writeSheet(target.accessToken, spreadsheetId, content);
    } catch (error) {
      // The user deleted the spreadsheet: make a new one for the month.
      if (!(error instanceof GoogleFileNotFoundError) || !existingId) throw error;
      spreadsheetId = await this.createSpreadsheet(target);
      await this.gateway.writeSheet(target.accessToken, spreadsheetId, content);
    }

    await this.saveSheet(target, spreadsheetId, target.fingerprint);
  }

  private async createSpreadsheet(target: MonthTarget): Promise<string> {
    const id = await this.gateway.createSpreadsheet(
      target.accessToken,
      spreadsheetName(target.month),
      target.folderId,
    );
    // Saved before the first write, with no fingerprint, so a run that fails
    // after this point reuses the file instead of leaving an orphan in Drive.
    await this.saveSheet(target, id, "");
    return id;
  }

  private saveSheet(
    target: MonthTarget,
    spreadsheetId: string,
    fingerprint: string,
  ): Promise<void> {
    return this.monthSheets.save({
      userId: target.connection.userId,
      connectionId: target.connection.id,
      month: target.month,
      spreadsheetId,
      fingerprint,
      syncedAt: target.now,
    });
  }
}
