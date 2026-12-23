import { Inject, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { ServerBusyException } from "../../../../infrastructure/filters/server-busy.exception";
import { SessionIssuer, type IssuedSession } from "../session-issuer";
import { hashToken } from "../tokens";

/**
 * Two requests can legitimately send the same token: two tabs that refresh at
 * once, or a retry after a lost response. A token revoked this recently is
 * refused but not treated as theft.
 */
export const REUSE_GRACE_MS = 10_000;

/**
 * A rotation never commits later than this after the refresh started. The
 * browser gives up on a refresh after 20 seconds (`REFRESH_TIMEOUT_MS` in
 * apps/web/src/lib/auth/session.ts): a rotation that committed after that
 * would revoke the cookie the browser still holds and set one nobody reads,
 * so its next refresh would look like theft and sign it out. Past this
 * deadline the rotation rolls back and answers 503, and the old token stays
 * good. Keep it well under the browser's timeout: the gap covers the time the
 * request waits before it reaches this use case, the last two writes, the
 * commit and the answer's way back.
 *
 * It covers the browser's own timeout only. If the connection drops or a proxy
 * cancels the request while it waits, the rotation can still commit; the
 * answer is lost, the retry is refused as a race, and the browser keeps the
 * old cookie until it signs in again (the "lost answer" case, older than this
 * deadline).
 */
export const REFRESH_DEADLINE_MS = 12_000;

/**
 * The session is over (no cookie, unknown, expired, revoked or reused token,
 * user gone or disabled): the browser must sign in again, and the controller
 * drops the cookie. Only this refusal ends a session; any other failure (a
 * race, a busy database) leaves the cookie alone so the browser can retry.
 */
export class SessionEndedException extends UnauthorizedException {
  constructor() {
    super({ message: "Your session has ended. Sign in again.", code: "SIGNED_OUT" });
  }
}

/**
 * Refused because another request rotated the same token a moment ago. That
 * request's answer holds the new cookie, so this answer must not clear it.
 * Sent only while the session lives on: a token revoked by a sign-out, even a
 * moment ago, gets `SessionEndedException`.
 */
export class RefreshRaceException extends UnauthorizedException {
  constructor() {
    super({
      message: "This session was refreshed by another request. Try again.",
      code: "REFRESH_RACE",
    });
  }
}

/** Gives up with a retryable 503 once `deadline` (ms) has passed. */
function assertBefore(deadline: number): void {
  if (Date.now() > deadline) throw new ServerBusyException();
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
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
  ) {}

  async execute(rawToken: string | undefined, userAgent: string | null): Promise<IssuedSession> {
    if (!rawToken) throw new SessionEndedException();
    const deadline = Date.now() + REFRESH_DEADLINE_MS;

    const token = await this.refreshTokens.findByHash(hashToken(rawToken));
    if (!token) throw new SessionEndedException();
    // Read after the lookup, which can take seconds on a busy server.
    const now = new Date();

    if (token.revokedAt) {
      if (now.getTime() - token.revokedAt.getTime() <= REUSE_GRACE_MS) {
        throw await this.refusalOfRevoked(token.familyId, now);
      }
      this.logger.warn(`Refresh token reused; signing out session family ${token.familyId}`);
      await this.endFamily(token.familyId);
      throw new SessionEndedException();
    }

    if (token.expiresAt <= now) throw new SessionEndedException();

    const user = await this.users.findById(token.userId);
    if (!user || user.isDisabled) {
      await this.endFamily(token.familyId);
      throw new SessionEndedException();
    }

    // Built before the transaction: on a slow or overloaded server every moment
    // inside it counts toward its timeout while it holds the family's lock, so
    // it holds only the three statements below. A transaction that times out
    // rolls back, so the old token stays valid and the browser can retry.
    const next = this.sessions.prepare(user, userAgent, token.familyId);

    // Under the family's lock, so a sign-out of this session cannot fall between
    // revoking the old token and storing the new one (which would leave the new
    // one alive). Conditional: when two requests race on one token, only one rotates it.
    await this.uow.run(async () => {
      await this.refreshTokens.lockFamily(token.familyId);
      // The lock can take seconds on a busy server: past the deadline the
      // browser may have given up, so change nothing (see REFRESH_DEADLINE_MS).
      assertBefore(deadline);
      // Read once the lock is held, which can take seconds: the grace for a
      // token sent twice counts from the moment the rotation really happens.
      const rotatedAt = new Date();
      if (!(await this.refreshTokens.revokeIfActive(token.id, rotatedAt))) {
        throw await this.refusalOfRevoked(token.familyId, rotatedAt);
      }
      await this.sessions.store(next);
      // Checked again just before the commit: the two writes can be slow too.
      // Throwing here rolls both back.
      assertBefore(deadline);
    });
    return this.sessions.issued(next);
  }

  /**
   * The refusal for a token revoked a moment ago. A rotation revoked it when
   * the session still has a live token, the one that rotation's answer set: a
   * race, and the browser retries with the newer cookie. Any other revocation
   * (a sign-out here or on another device, a password change, the user
   * disabled) revoked the whole family, so the session is over.
   */
  private async refusalOfRevoked(familyId: string, now: Date): Promise<UnauthorizedException> {
    return (await this.refreshTokens.hasActiveToken(familyId, now))
      ? new RefreshRaceException()
      : new SessionEndedException();
  }

  /** Revokes the whole family, under its lock, so a rotation in flight cannot leave a token alive. */
  private async endFamily(familyId: string): Promise<void> {
    await this.uow.run(async () => {
      await this.refreshTokens.lockFamily(familyId);
      await this.refreshTokens.revokeFamily(familyId, new Date());
    });
  }
}
