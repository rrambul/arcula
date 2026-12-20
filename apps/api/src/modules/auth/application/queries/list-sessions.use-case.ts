import { Inject, Injectable } from "@nestjs/common";
import type { SessionInfo } from "@arcula/shared-types";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";
import { hashToken } from "../tokens";

/** The user's signed-in devices, the current one marked. */
@Injectable()
export class ListSessionsUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
  ) {}

  async execute(userId: string, currentRefreshToken: string | undefined): Promise<SessionInfo[]> {
    const [active, current] = await Promise.all([
      this.refreshTokens.listActive(userId, new Date()),
      currentRefreshToken ? this.refreshTokens.findByHash(hashToken(currentRefreshToken)) : null,
    ]);
    return active.map((token) => ({
      id: token.familyId,
      userAgent: token.userAgent,
      lastActiveAt: token.createdAt.toISOString(),
      current: current?.userId === userId && current.familyId === token.familyId,
    }));
  }
}
