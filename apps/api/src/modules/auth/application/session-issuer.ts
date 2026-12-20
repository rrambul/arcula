import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { AuthSession } from "@arcula/shared-types";
import { AccessTokens } from "../../../infrastructure/auth/access-tokens";
import { AuthConfig } from "../../../infrastructure/auth/auth-config";
import type { UserEntity } from "../domain/entities/user.entity";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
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
    const refreshToken = newOpaqueToken();
    const refreshExpiresAt = new Date(Date.now() + this.config.refreshTokenTtlMs);
    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt: refreshExpiresAt,
      userAgent: userAgent ? userAgent.slice(0, USER_AGENT_MAX) : null,
    });
    const access = this.accessTokens.sign(user.id);
    return {
      session: { accessToken: access.token, expiresIn: access.expiresIn, user: user.toPublic() },
      refreshToken,
      refreshExpiresAt,
    };
  }
}
