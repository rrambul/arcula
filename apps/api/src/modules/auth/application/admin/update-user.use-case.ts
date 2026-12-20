import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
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
  ) {}

  async execute(
    adminId: string,
    targetId: string,
    input: UpdateManagedUserInput,
  ): Promise<ManagedUser> {
    if (adminId === targetId) {
      throw new BadRequestException("You cannot change your own role or disable your own account.");
    }
    if (!(await this.users.findById(targetId))) {
      throw new NotFoundException("User not found");
    }

    await this.uow.run(async () => {
      const now = new Date();
      if (input.role !== undefined) await this.users.setRole(targetId, input.role);
      if (input.disabled !== undefined) {
        await this.users.setDisabledAt(targetId, input.disabled ? now : null);
        // A disabled user is signed out everywhere at once.
        if (input.disabled) await this.refreshTokens.revokeAllForUser(targetId, now);
      }
    });
    // The new role or state applies to the user's next request, not after the cache expires.
    this.activeUsers.forget(targetId);

    const row = (await this.users.list()).find((u) => u.id === targetId);
    if (!row) throw new NotFoundException("User not found");
    return toManagedUser(row);
  }
}
