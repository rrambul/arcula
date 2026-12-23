import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { UserRole } from "@arcula/shared-types";
import type { ManagedUser } from "@arcula/shared-types";
import type { UpdateManagedUserInput } from "@arcula/shared-validators";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import {
  INVITE_REPOSITORY,
  type IInviteRepository,
} from "../../domain/repositories/invite.repository.interface";
import {
  PASSWORD_RESET_TOKEN_REPOSITORY,
  type IPasswordResetTokenRepository,
} from "../../domain/repositories/password-reset-token.repository.interface";
import { toManagedUser } from "./to-managed-user";

/**
 * The admin changes another user's role, or disables or enables the account.
 * Never their own: that is how an install ends up with no admin.
 */
@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    private readonly activeUsers: ActiveUsers,
    @Inject(INVITE_REPOSITORY) private readonly invites: IInviteRepository,
    @Inject(PASSWORD_RESET_TOKEN_REPOSITORY)
    private readonly resetTokens: IPasswordResetTokenRepository,
  ) {}

  async execute(
    adminId: string,
    targetId: string,
    input: UpdateManagedUserInput,
  ): Promise<ManagedUser> {
    if (adminId === targetId) {
      throw new BadRequestException("You cannot change your own role or disable your own account.");
    }
    await this.uow.run(async () => {
      // One admin change at a time, and the actor must still be an admin once
      // it is their turn: two admins demoting each other at once must not
      // leave the install with none.
      await this.users.lockAdministration();
      const actor = await this.users.findById(adminId);
      if (actor?.role !== UserRole.ADMIN || actor.isDisabled) {
        throw new ForbiddenException("Only an admin can do this");
      }
      if (!(await this.users.findById(targetId))) {
        throw new NotFoundException("User not found");
      }

      // Waits for every rotation in flight, so the tokens they store are
      // revoked below too. Taken before the user's row is written, in the
      // same order as a revocation of one session.
      if (input.disabled) await this.refreshTokens.lockUserFamilies(targetId);
      const now = new Date();
      if (input.role !== undefined) await this.users.setRole(targetId, input.role);
      if (input.disabled !== undefined) {
        await this.users.setDisabledAt(targetId, input.disabled ? now : null);
        // A disabled user is signed out everywhere at once, and their reset links die.
        if (input.disabled) {
          await this.refreshTokens.revokeAllForUser(targetId, now);
          await this.resetTokens.revokeAllForUser(targetId, now);
        }
      }
      // Invites an admin made stop working once they are no longer an admin.
      if (input.role === UserRole.MEMBER || input.disabled === true) {
        await this.invites.deletePendingCreatedBy(targetId);
      }
    });
    // The new role or state applies to the user's next request, not after the cache expires.
    this.activeUsers.forget(targetId);

    const row = (await this.users.list()).find((u) => u.id === targetId);
    if (!row) throw new NotFoundException("User not found");
    return toManagedUser(row);
  }
}
