import { Inject, Injectable } from "@nestjs/common";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import { hashToken } from "../tokens";

/** Ends the session the cookie belongs to. Signing out twice is not an error. */
@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
  ) {}

  async execute(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const token = await this.refreshTokens.findByHash(hashToken(rawToken));
    if (token) await this.refreshTokens.revokeFamily(token.familyId, new Date());
  }
}
