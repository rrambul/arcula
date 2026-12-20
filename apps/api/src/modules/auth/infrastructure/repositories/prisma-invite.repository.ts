import { Injectable } from "@nestjs/common";
import type { Invite as PrismaInvite } from "@arcula/database";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { USER_ROLE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";
import type {
  IInviteRepository,
  InviteRecord,
  NewInvite,
} from "../../domain/repositories/invite.repository.interface";

const toRecord = (row: PrismaInvite): InviteRecord => ({
  id: row.id,
  email: row.email,
  role: USER_ROLE_FROM_DB[row.role],
  expiresAt: row.expiresAt,
  usedAt: row.usedAt,
  createdAt: row.createdAt,
});

@Injectable()
export class PrismaInviteRepository implements IInviteRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async create(data: NewInvite): Promise<InviteRecord> {
    return toRecord(await this.uow.client.invite.create({ data }));
  }

  consume(tokenHash: string, now: Date): Promise<InviteRecord | null> {
    return this.uow.transaction(async (db) => {
      const { count } = await db.invite.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (count !== 1) return null;
      const row = await db.invite.findUnique({ where: { tokenHash } });
      return row ? toRecord(row) : null;
    });
  }

  async isUsable(tokenHash: string, now: Date): Promise<boolean> {
    const count = await this.uow.client.invite.count({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
    });
    return count > 0;
  }

  async listPending(now: Date): Promise<InviteRecord[]> {
    const rows = await this.uow.client.invite.findMany({
      where: { usedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toRecord);
  }

  async delete(id: string): Promise<boolean> {
    const { count } = await this.uow.client.invite.deleteMany({ where: { id } });
    return count === 1;
  }

  async deletePendingCreatedBy(userId: string): Promise<void> {
    await this.uow.client.invite.deleteMany({ where: { createdById: userId, usedAt: null } });
  }

  async purge(before: Date): Promise<number> {
    const { count } = await this.uow.client.invite.deleteMany({
      where: { expiresAt: { lt: before } },
    });
    return count;
  }
}
