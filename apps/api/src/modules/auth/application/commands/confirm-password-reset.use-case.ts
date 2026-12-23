import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { ConfirmPasswordResetInput } from "@arcula/shared-validators";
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
import {
  PASSWORD_RESET_TOKEN_REPOSITORY,
  type IPasswordResetTokenRepository,
} from "../../domain/repositories/password-reset-token.repository.interface";
import { PASSWORD_HASHER, type IPasswordHasher } from "../ports/password-hasher.interface";
import { hashToken } from "../tokens";
import { ActiveUsers } from "../../../../infrastructure/auth/active-users";

/** Sets the password from a reset link and signs the user out everywhere. */
@Injectable()
export class ConfirmPasswordResetUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(PASSWORD_RESET_TOKEN_REPOSITORY)
    private readonly resetTokens: IPasswordResetTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: IPasswordHasher,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    private readonly activeUsers: ActiveUsers,
  ) {}

  async execute(input: ConfirmPasswordResetInput): Promise<void> {
    const tokenHash = hashToken(input.token);
    // A bad link is refused before hashing (no argon2 run for a guess). Only
    // a read: the link is spent below, once the user's sessions are locked.
    const userId = await this.resetTokens.findUsableUserId(tokenHash, new Date());
    if (!userId) throw new BadRequestException("This reset link is not valid or has expired.");
    const passwordHash = await this.hasher.hash(input.password);
    await this.uow.run(async () => {
      // Waits for every rotation in flight, so the tokens they store are
      // revoked too. Taken before the user's row is written, in the same
      // order as a revocation of one session.
      await this.refreshTokens.lockUserFamilies(userId);
      // Read once the locks are held: a rotation that won a lock first has
      // signed its access token by now, so the cut-off below ends that token
      // too.
      const now = new Date();
      // Another request may have spent the link meanwhile.
      if ((await this.resetTokens.consume(tokenHash, now)) !== userId) {
        throw new BadRequestException("This reset link is not valid or has expired.");
      }
      await this.users.updatePasswordHash(userId, passwordHash);
      await this.refreshTokens.revokeAllForUser(userId, now);
      // Any other link (an admin's, an older email) dies with this reset.
      await this.resetTokens.revokeAllForUser(userId, now);
      // Every access token already handed out stops working too.
      await this.users.invalidateAccessTokens(userId, now);
    });
    this.activeUsers.forget(userId);
  }
}
