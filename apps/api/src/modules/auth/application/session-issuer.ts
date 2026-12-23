import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { AuthSession } from "@arcula/shared-types";
import { AccessTokens } from "../../../infrastructure/auth/access-tokens";
import { AuthConfig } from "../../../infrastructure/auth/auth-config";
import type { UserEntity } from "../domain/entities/user.entity";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
  type NewRefreshToken,
} from "../domain/repositories/refresh-token.repository.interface";
import { hashToken, newOpaqueToken } from "./tokens";

/** The column is VARCHAR(500); a longer header is cut, never refused. */
const USER_AGENT_MAX = 500;

export interface IssuedSession {
  /** The response body. */
  session: AuthSession;
  /** Goes into the httpOnly cookie, never into the body. */
  refreshToken: string;
  refreshExpiresAt: Date;
}

/**
 * A session built but not stored yet: everything but the database write. See
 * `SessionIssuer.prepare`.
 */
export interface PreparedSession {
  /** The row `store` writes. */
  record: NewRefreshToken;
  refreshToken: string;
  refreshExpiresAt: Date;
  accessToken: string;
  /** The access token's lifetime in seconds, counted from `signedAt`. */
  accessExpiresIn: number;
  /** When the access token was signed, in ms. */
  signedAt: number;
  user: UserEntity;
}

/** Signs a user in: a new refresh token (stored as a hash) and a new access token. */
@Injectable()
export class SessionIssuer {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly accessTokens: AccessTokens,
    private readonly config: AuthConfig,
  ) {}

  /** A new session, or with `familyId` the next token of an existing one. */
  async issue(
    user: UserEntity,
    userAgent: string | null,
    familyId: string = randomUUID(),
  ): Promise<IssuedSession> {
    const prepared = this.prepare(user, userAgent, familyId);
    await this.store(prepared);
    return this.issued(prepared);
  }

  /**
   * The CPU part of `issue`, with no database call: the random token, its hash
   * and the signed access token. A caller that stores the token inside a
   * transaction prepares it first, so the transaction holds its locks only for
   * the writes. The access token is signed here, before the token is stored:
   * a revocation that lands after the write and sets the user's
   * `tokensValidAfter` (signing one device out from Settings, signing out the
   * other devices, a password change or reset) sets it later than this
   * token's issue time, so the token dies with the session. A plain sign-out
   * (`LogoutUseCase`) revokes only the refresh family: an access token already
   * handed out works until it expires.
   */
  prepare(user: UserEntity, userAgent: string | null, familyId: string): PreparedSession {
    const refreshToken = newOpaqueToken();
    const refreshExpiresAt = new Date(Date.now() + this.config.refreshTokenTtlMs);
    const signedAt = Date.now();
    const access = this.accessTokens.sign(user.id);
    return {
      record: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        familyId,
        expiresAt: refreshExpiresAt,
        userAgent: userAgent ? userAgent.slice(0, USER_AGENT_MAX) : null,
      },
      refreshToken,
      refreshExpiresAt,
      accessToken: access.token,
      accessExpiresIn: access.expiresIn,
      signedAt,
      user,
    };
  }

  /** The one database write of a session: the hashed refresh token. */
  async store(prepared: PreparedSession): Promise<void> {
    await this.refreshTokens.create(prepared.record);
  }

  /**
   * The answer for a stored session. `expiresIn` leaves out the time spent
   * since the access token was signed (a slow server can take seconds to
   * store it), so the browser refreshes before the token really expires.
   */
  issued(prepared: PreparedSession): IssuedSession {
    const elapsedSeconds = Math.floor((Date.now() - prepared.signedAt) / 1000);
    return {
      session: {
        accessToken: prepared.accessToken,
        expiresIn: Math.max(0, prepared.accessExpiresIn - elapsedSeconds),
        user: prepared.user.toPublic(),
      },
      refreshToken: prepared.refreshToken,
      refreshExpiresAt: prepared.refreshExpiresAt,
    };
  }
}
