import { Inject, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import { SessionIssuer, type IssuedSession } from "../session-issuer";
import { hashToken } from "../tokens";

/**
 * Two requests can legitimately send the same token: two tabs that refresh at
 * once, or a retry after a lost response. A token revoked this recently is
 * refused but not treated as theft.
 */
export const REUSE_GRACE_MS = 10_000;

const SIGNED_OUT = "Your session has ended. Sign in again.";

/**
 * Refused because another request rotated the same token a moment ago. That
 * request's answer holds the new cookie, so this answer must not clear it.
 */
export class RefreshRaceException extends UnauthorizedException {
  constructor() {
    super("This session was refreshed by another request. Try again.");
  }
}

/**
 * Rotates the refresh token: the one sent is revoked and a new one in the same
 * family is issued. A token used again after its grace period means two
 * parties hold it, so the whole family is revoked and both must sign in again.
 */
@Injectable()
export class RefreshSessionUseCase {
  private readonly logger = new Logger(RefreshSessionUseCase.name);

  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(rawToken: string | undefined, userAgent: string | null): Promise<IssuedSession> {
    if (!rawToken) throw new UnauthorizedException(SIGNED_OUT);

    const now = new Date();
    const token = await this.refreshTokens.findByHash(hashToken(rawToken));
    if (!token) throw new UnauthorizedException(SIGNED_OUT);

    if (token.revokedAt) {
      if (now.getTime() - token.revokedAt.getTime() <= REUSE_GRACE_MS) {
        throw new RefreshRaceException();
      }
      this.logger.warn(`Refresh token reused; signing out session family ${token.familyId}`);
      await this.refreshTokens.revokeFamily(token.familyId, now);
      throw new UnauthorizedException(SIGNED_OUT);
    }

    if (token.expiresAt <= now) throw new UnauthorizedException(SIGNED_OUT);

    const user = await this.users.findById(token.userId);
    if (!user || user.isDisabled) {
      await this.refreshTokens.revokeFamily(token.familyId, now);
      throw new UnauthorizedException(SIGNED_OUT);
    }

    // Conditional: when two requests race on one token, only one rotates it.
    if (!(await this.refreshTokens.revokeIfActive(token.id, now))) {
      throw new RefreshRaceException();
    }
    return this.sessions.issue(user, userAgent, token.familyId);
  }
}
