import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  REFRESH_TOKEN_REPOSITORY,
  type IRefreshTokenRepository,
} from "../../domain/repositories/refresh-token.repository.interface";

/** Signs one of the user's devices out. Another user's session id answers 404. */
@Injectable()
export class RevokeSessionUseCase {
  constructor(
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly refreshTokens: IRefreshTokenRepository,
  ) {}

  async execute(userId: string, sessionId: string): Promise<void> {
    if (!(await this.refreshTokens.revokeUserFamily(userId, sessionId, new Date()))) {
      throw new NotFoundException("Session not found");
    }
  }
}
