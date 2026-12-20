import { Inject, Injectable } from "@nestjs/common";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { hashToken } from "../tokens";

/** Ends the session the cookie belongs to. Signing out twice is not an error. */
@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
  ) {}

  async execute(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const token = await this.refreshTokens.findByHash(hashToken(rawToken));
    if (!token) return;
    // Waits for a rotation of this session in flight, then revokes its new token too.
    await this.uow.run(async () => {
      await this.refreshTokens.lockFamily(token.familyId);
      await this.refreshTokens.revokeFamily(token.familyId, new Date());
    });
  }
}
