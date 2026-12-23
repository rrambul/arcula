import { Inject, Injectable, NotFoundException } from "@nestjs/common";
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

/** Signs one of the user's devices out. Another user's session id answers 404. */
@Injectable()
export class RevokeSessionUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    private readonly activeUsers: ActiveUsers,
  ) {}

  async execute(userId: string, sessionId: string): Promise<void> {
    await this.uow.run(async () => {
      // A session is one family. Its lock waits for a rotation in flight, so
      // the token that rotation stores is revoked too, not left alive.
      await this.refreshTokens.lockFamily(sessionId);
      const now = new Date();
      if (!(await this.refreshTokens.revokeUserFamily(userId, sessionId, now))) {
        throw new NotFoundException("Session not found");
      }
      // An access token carries no session id, so all of them go: the device
      // signed out loses access now, and the user's other devices refresh once.
      await this.users.invalidateAccessTokens(userId, now);
    });
    this.activeUsers.forget(userId);
  }
}
