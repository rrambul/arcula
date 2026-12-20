import { ConflictException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  PROFILE_REPOSITORY,
  type IProfileRepository,
} from "../../domain/repositories/profile.repository.interface";
import { AUTH_USERS, type IAuthUsers } from "../../domain/repositories/auth-users.interface";
import { DisconnectDriveUseCase } from "../../../google-drive/application/commands/disconnect-drive.use-case";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";

@Injectable()
export class DeleteAccountUseCase {
  private readonly logger = new Logger(DeleteAccountUseCase.name);

  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
    @Inject(AUTH_USERS)
    private readonly authUsers: IAuthUsers,
    private readonly disconnectDrive: DisconnectDriveUseCase,
    private readonly activeUsers: ActiveUsers,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
  ) {}

  async execute(userId: string) {
    const profile = await this.profiles.findById(userId);

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    // A quick check before calling Google; it is repeated under the lock below.
    await this.assertNotLastAdmin(userId);

    // Gives the Google Drive access back while the stored token still exists.
    // Best effort: the cascade below removes the token either way.
    try {
      await this.disconnectDrive.execute(userId);
    } catch (error) {
      this.logger.warn(
        `Could not disconnect Google Drive for ${userId}: ${(error as Error).message}`,
      );
    }

    // One statement: deleting the login cascades to the profile, every row the
    // user owns and every session, so no deletion is ever left half-done. Under
    // the administration lock, so two admins deleting themselves at once cannot
    // both pass the last-admin check.
    await this.uow.run(async () => {
      await this.authUsers.lockAdministration();
      await this.assertNotLastAdmin(userId);
      await this.authUsers.delete(userId);
    });
    // The guard's cache would otherwise accept the user's access token for a few more seconds.
    this.activeUsers.forget(userId);
  }

  private async assertNotLastAdmin(userId: string): Promise<void> {
    if (await this.authUsers.isLastAdminWithOthers(userId)) {
      throw new ConflictException(
        "You are the only admin. Make another user an admin before you delete your account.",
      );
    }
  }
}
