import { Inject, Injectable } from "@nestjs/common";
import type { ResetLink } from "@arcula/shared-types";
import { AuthConfig } from "../../../infrastructure/auth/auth-config";
import {
  PASSWORD_RESET_TOKEN_REPOSITORY,
  type IPasswordResetTokenRepository,
} from "../domain/repositories/password-reset-token.repository.interface";
import { hashToken, newOpaqueToken } from "./tokens";

/** A link the user opens from their own email: short-lived. */
export const EMAILED_RESET_TTL_MS = 60 * 60 * 1000;
/** A link the admin passes on by hand: long enough to reach the person. */
export const ADMIN_RESET_TTL_MS = 24 * 60 * 60 * 1000;

/** Makes one-time password reset links. Only the token's hash is stored. */
@Injectable()
export class ResetLinks {
  constructor(
    @Inject(PASSWORD_RESET_TOKEN_REPOSITORY)
    private readonly tokens: IPasswordResetTokenRepository,
    private readonly config: AuthConfig,
  ) {}

  async create(userId: string, ttlMs: number): Promise<ResetLink> {
    const token = newOpaqueToken();
    const expiresAt = new Date(Date.now() + ttlMs);
    await this.tokens.create({ userId, tokenHash: hashToken(token), expiresAt });
    return {
      url: `${this.config.appUrl}/update-password?token=${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  }
}
