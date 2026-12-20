import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import {
  DRIVE_CONNECTION_REPOSITORY,
  type IDriveConnectionRepository,
} from "../../domain/repositories/drive-connection.repository.interface";
import {
  GOOGLE_DRIVE_GATEWAY,
  type IGoogleDriveGateway,
} from "../../domain/services/google-drive.gateway.interface";
import { DRIVE_SECRETS, type IDriveSecrets } from "../../domain/services/drive-secrets.interface";
import { isDriveAvailable } from "../drive-status";
import { SyncDriveUseCase } from "./sync-drive.use-case";

/**
 * Keeps the sheets of every user with automatic sync on up to date. Users run
 * one after another, least recently synced first, so one run stays inside
 * Google's quotas; a month with no change costs no Google call at all.
 */
@Injectable()
export class AutoSyncDriveUseCase {
  private readonly logger = new Logger(AutoSyncDriveUseCase.name);
  private running = false;

  constructor(
    @Inject(DRIVE_CONNECTION_REPOSITORY)
    private readonly connections: IDriveConnectionRepository,
    @Inject(GOOGLE_DRIVE_GATEWAY)
    private readonly gateway: IGoogleDriveGateway,
    @Inject(DRIVE_SECRETS)
    private readonly secrets: IDriveSecrets,
    private readonly syncDrive: SyncDriveUseCase,
  ) {}

  /** Returns how many users it synced. */
  async execute(now: () => Date = () => new Date()): Promise<number> {
    if (!isDriveAvailable(this.gateway, this.secrets)) return 0;
    const userIds = await this.connections.findAutoSyncUserIds();
    let synced = 0;
    for (const userId of userIds) {
      // One user whose sync fails (revoked access, a Google error, a manual
      // sync already running) must not stop the others.
      try {
        await this.syncDrive.execute(userId, now());
        synced += 1;
      } catch (error) {
        this.logger.warn(`Google Drive sync for ${userId} failed: ${(error as Error).message}`);
      }
    }
    return synced;
  }

  @Cron("*/10 * * * *")
  async handleCron(): Promise<void> {
    // A run that outlasts the interval must not overlap the next one.
    if (this.running) return;
    this.running = true;
    try {
      await this.execute();
    } catch (error) {
      this.logger.warn(`Google Drive auto-sync failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
