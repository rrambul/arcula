import { BadRequestException, Inject, Injectable } from "@nestjs/common";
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
import { hashToken } from "../tokens";

/**
 * Signs out every one of the user's devices except this one. "This one" is
 * the session of the refresh cookie the request carries; without one that
 * belongs to the user, nothing is revoked (400), so the button can never sign
 * the device that pressed it out too.
 */
@Injectable()
export class RevokeOtherSessionsUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    private readonly activeUsers: ActiveUsers,
  ) {}

  async execute(userId: string, currentRefreshToken: string | undefined): Promise<void> {
    const current = currentRefreshToken
      ? await this.refreshTokens.findByHash(hashToken(currentRefreshToken))
      : null;
    if (current?.userId !== userId) {
      throw new BadRequestException("This device's session was not found. Sign in again first.");
    }
    await this.uow.run(async () => {
      // Waits for every rotation in flight on the other sessions, so the
      // tokens they store are revoked too.
      await this.refreshTokens.lockUserFamilies(userId, current.familyId);
      const now = new Date();
      await this.refreshTokens.revokeAllForUser(userId, now, current.familyId);
      // An access token carries no session id, so all of them go, as when one
      // device is signed out: the others lose access now, this one refreshes once.
      await this.users.invalidateAccessTokens(userId, now);
    });
    this.activeUsers.forget(userId);
  }
}
