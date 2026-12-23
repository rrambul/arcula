import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ChangePasswordInput } from "@arcula/shared-validators";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import {
  PASSWORD_RESET_TOKEN_REPOSITORY,
  type IPasswordResetTokenRepository,
} from "../../domain/repositories/password-reset-token.repository.interface";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { PASSWORD_HASHER, type IPasswordHasher } from "../ports/password-hasher.interface";
import { hashToken } from "../tokens";

/** Sets a new password and signs out every other session; this one stays signed in. */
@Injectable()
export class ChangePasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    @Inject(PASSWORD_RESET_TOKEN_REPOSITORY)
    private readonly resetTokens: IPasswordResetTokenRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    private readonly activeUsers: ActiveUsers,
  ) {}

  async execute(
    userId: string,
    input: ChangePasswordInput,
    currentRefreshToken: string | undefined,
  ): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException("User not found");

    if (!(await this.hasher.verify(user.passwordHash, input.currentPassword))) {
      throw new ForbiddenException("Your current password is not right.");
    }

    const passwordHash = await this.hasher.hash(input.newPassword);
    const current = currentRefreshToken
      ? await this.refreshTokens.findByHash(hashToken(currentRefreshToken))
      : null;
    const keepFamily = current?.userId === userId ? current.familyId : undefined;

    await this.uow.run(async () => {
      // Waits for every rotation in flight on the other sessions, so the
      // tokens they store are revoked too. Taken before the user's row is
      // written, in the same order as a revocation of one session.
      await this.refreshTokens.lockUserFamilies(userId, keepFamily);
      await this.users.updatePasswordHash(userId, passwordHash);
      const now = new Date();
      await this.refreshTokens.revokeAllForUser(userId, now, keepFamily);
      // Every other device loses its access token now, not in 15 minutes (this
      // tab refreshes once), and any pending reset link stops working.
      await this.users.invalidateAccessTokens(userId, now);
      await this.resetTokens.revokeAllForUser(userId, now);
    });
    this.activeUsers.forget(userId);
  }
}
