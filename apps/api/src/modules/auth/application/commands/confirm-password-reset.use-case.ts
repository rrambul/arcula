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
  ) {}

  async execute(input: ConfirmPasswordResetInput): Promise<void> {
    const passwordHash = await this.hasher.hash(input.password);
    await this.uow.run(async () => {
      const now = new Date();
      const userId = await this.resetTokens.consume(hashToken(input.token), now);
      if (!userId) {
        throw new BadRequestException("This reset link is not valid or has expired.");
      }
      await this.users.updatePasswordHash(userId, passwordHash);
      await this.refreshTokens.revokeAllForUser(userId, now);
    });
  }
}
