import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { IPasswordResetTokenRepository } from "../../domain/repositories/password-reset-token.repository.interface";

@Injectable()
export class PrismaPasswordResetTokenRepository implements IPasswordResetTokenRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async create(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    await this.uow.client.passwordResetToken.create({ data });
  }

  consume(tokenHash: string, now: Date): Promise<string | null> {
    return this.uow.transaction(async (db) => {
      const { count } = await db.passwordResetToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (count !== 1) return null;
      const row = await db.passwordResetToken.findUnique({
        where: { tokenHash },
        select: { userId: true },
      });
      return row?.userId ?? null;
    });
  }

  async findUsableUserId(tokenHash: string, now: Date): Promise<string | null> {
    const row = await this.uow.client.passwordResetToken.findFirst({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
      select: { userId: true },
    });
    return row?.userId ?? null;
  }

  async revokeAllForUser(userId: string, at: Date): Promise<void> {
    await this.uow.client.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: at },
    });
  }

  async purge(before: Date): Promise<number> {
    const { count } = await this.uow.client.passwordResetToken.deleteMany({
      where: { expiresAt: { lt: before } },
    });
    return count;
  }
}
