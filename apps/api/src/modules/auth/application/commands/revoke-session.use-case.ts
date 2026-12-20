import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";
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
    private readonly activeUsers: ActiveUsers,
  ) {}

  async execute(userId: string, sessionId: string): Promise<void> {
    const now = new Date();
    if (!(await this.refreshTokens.revokeUserFamily(userId, sessionId, now))) {
      throw new NotFoundException("Session not found");
    }
    // An access token carries no session id, so all of them go: the device
    // signed out loses access now, and the user's other devices refresh once.
    await this.users.invalidateAccessTokens(userId, now);
    this.activeUsers.forget(userId);
  }
}
