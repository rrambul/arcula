import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  PROFILE_REPOSITORY,
  type IProfileRepository,
} from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS, type IAuthUsers } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";

@Injectable()
export class DeleteAccountUseCase {
  private readonly logger = new Logger(DeleteAccountUseCase.name);

  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
    @Inject(AUTH_USERS)
    private readonly authUsers: IAuthUsers,
    private readonly disconnectDrive: DisconnectDriveUseCase,
  ) {}

  async execute(userId: string) {
    const profile = await this.profiles.findById(userId);

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    // The login goes first and the rows after it, in steps, with no database
    // transaction held open across the call to Supabase. If Supabase refuses,
    // nothing is deleted and the user can sign in and try again. If the
    // cascade fails after the login is gone, the mark stays and the hourly
    // sweep (CompletePendingDeletionsUseCase) finishes the deletion.
    await this.profiles.markDeletionRequested(userId, new Date());
    try {
      await this.authUsers.delete(userId);
    } catch (error) {
      await this.profiles.clearDeletionRequested(userId);
      throw error;
    }

    // Gives the Google Drive access back. Best effort: the cascade below
    // removes the stored token either way.
    try {
      await this.disconnectDrive.execute(userId);
    } catch (error) {
      this.logger.warn(
        `Could not disconnect Google Drive for ${userId}: ${(error as Error).message}`,
      );
    }

    // Cascade delete removes all user data (transactions, categories, etc.)
    await this.profiles.delete(userId);
  }
}
