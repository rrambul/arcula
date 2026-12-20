import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import {
  PROFILE_REPOSITORY,
  type IProfileRepository,
} from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS, type IAuthUsers } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";

/**
 * A deletion still in flight takes seconds. A mark older than this belongs to
 * one that stopped between steps (a crash, or a failed cascade).
 */
export const STALE_DELETION_MS = 15 * 60_000;

/**
 * Finishes account deletions that stopped between steps. The user asked for
 * the deletion, so it is completed, never undone: the login is deleted again
 * (already gone counts as done), then the rows.
 */
@Injectable()
export class CompletePendingDeletionsUseCase {
  private readonly logger = new Logger(CompletePendingDeletionsUseCase.name);

  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
    @Inject(AUTH_USERS)
    private readonly authUsers: IAuthUsers,
    private readonly disconnectDrive: DisconnectDriveUseCase,
  ) {}

  /** Returns how many deletions it finished. */
  async execute(now: Date): Promise<number> {
    const pending = await this.profiles.findDeletionRequestedBefore(
      new Date(now.getTime() - STALE_DELETION_MS),
    );
    let finished = 0;
    for (const userId of pending) {
      // One account that still fails must not stop the others.
      try {
        await this.authUsers.delete(userId);
        await this.revokeDrive(userId);
        await this.profiles.delete(userId);
        finished += 1;
      } catch (error) {
        this.logger.warn(
          `Could not finish deleting account ${userId}: ${(error as Error).message}`,
        );
      }
    }
    return finished;
  }

  /** Best effort, as in DeleteAccountUseCase: the cascade removes the stored token either way. */
  private async revokeDrive(userId: string): Promise<void> {
    try {
      await this.disconnectDrive.execute(userId);
    } catch (error) {
      this.logger.warn(
        `Could not disconnect Google Drive for ${userId}: ${(error as Error).message}`,
      );
    }
  }

  @Cron("37 * * * *")
  async handleCron(): Promise<void> {
    try {
      const finished = await this.execute(new Date());
      if (finished > 0) this.logger.log(`Finished ${finished} pending account deletions`);
    } catch (error) {
      this.logger.warn(`Pending account deletion sweep failed: ${(error as Error).message}`);
    }
  }
}
