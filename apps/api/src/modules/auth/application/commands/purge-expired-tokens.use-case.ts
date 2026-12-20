import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import {
  PASSWORD_RESET_TOKEN_REPOSITORY,
  type IPasswordResetTokenRepository,
} from "../../domain/repositories/password-reset-token.repository.interface";
import {
  INVITE_REPOSITORY,
  type IInviteRepository,
} from "../../domain/repositories/invite.repository.interface";

/**
 * Revoked tokens are kept a while so reuse detection still recognizes them;
 * after this they are only clutter.
 */
export const KEEP_DEAD_TOKENS_MS = 7 * 24 * 60 * 60 * 1000;

/** Deletes refresh tokens, reset links and invites that can no longer be used. */
@Injectable()
export class PurgeExpiredTokensUseCase {
  private readonly logger = new Logger(PurgeExpiredTokensUseCase.name);

  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(PASSWORD_RESET_TOKEN_REPOSITORY)
    private readonly resetTokens: IPasswordResetTokenRepository,
    @Inject(INVITE_REPOSITORY) private readonly invites: IInviteRepository,
  ) {}

  async execute(now: Date): Promise<number> {
    const before = new Date(now.getTime() - KEEP_DEAD_TOKENS_MS);
    const counts = await Promise.all([
      this.refreshTokens.purge(before),
      this.resetTokens.purge(before),
      this.invites.purge(before),
    ]);
    return counts.reduce((sum, n) => sum + n, 0);
  }

  @Cron("17 4 * * *") // daily at 04:17 UTC
  async handleCron(): Promise<void> {
    try {
      const removed = await this.execute(new Date());
      if (removed > 0) this.logger.log(`Purged ${removed} expired tokens and invites`);
    } catch (error) {
      this.logger.warn(`Token purge failed: ${(error as Error).message}`);
    }
  }
}
