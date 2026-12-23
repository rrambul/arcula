import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IRefreshTokenRepository,
  NewRefreshToken,
  RefreshTokenRecord,
} from "../../domain/repositories/refresh-token.repository.interface";

const RECORD = {
  id: true,
  userId: true,
  familyId: true,
  expiresAt: true,
  revokedAt: true,
  userAgent: true,
  createdAt: true,
} as const;

@Injectable()
export class PrismaRefreshTokenRepository implements IRefreshTokenRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  create(data: NewRefreshToken): Promise<RefreshTokenRecord> {
    return this.uow.client.refreshToken.create({ data, select: RECORD });
  }

  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.uow.client.refreshToken.findUnique({ where: { tokenHash }, select: RECORD });
  }

  async revokeIfActive(id: string, at: Date): Promise<boolean> {
    const { count } = await this.uow.client.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: at },
    });
    return count === 1;
  }

  async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.uow.client.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: at },
    });
  }

  async hasActiveToken(familyId: string, now: Date): Promise<boolean> {
    const active = await this.uow.client.refreshToken.findFirst({
      where: { familyId, revokedAt: null, expiresAt: { gt: now } },
      select: { id: true },
    });
    return active !== null;
  }

  async lockFamily(familyId: string): Promise<void> {
    // The key hashes the text, but a UUID has two spellings: an uppercase id
    // from a URL would take another lock than the lowercase one Postgres
    // returns, and wait on nothing.
    const key = familyId.toLowerCase();
    await this.uow.client.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
  }

  async lockUserFamilies(userId: string, exceptFamilyId?: string): Promise<void> {
    const families = await this.uow.client.refreshToken.findMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptFamilyId ? { familyId: { not: exceptFamilyId } } : {}),
      },
      distinct: ["familyId"],
      orderBy: { familyId: "asc" },
      select: { familyId: true },
    });
    // One at a time, in the order above: the advisory locks of one user's
    // families are always taken in the same order, so two callers never deadlock.
    for (const { familyId } of families) await this.lockFamily(familyId);
  }

  async revokeUserFamily(userId: string, familyId: string, at: Date): Promise<boolean> {
    const { count } = await this.uow.client.refreshToken.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: at },
    });
    return count > 0;
  }

  async revokeAllForUser(userId: string, at: Date, exceptFamilyId?: string): Promise<void> {
    await this.uow.client.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptFamilyId ? { familyId: { not: exceptFamilyId } } : {}),
      },
      data: { revokedAt: at },
    });
  }

  listActive(userId: string, now: Date): Promise<RefreshTokenRecord[]> {
    return this.uow.client.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      select: RECORD,
    });
  }

  async purge(before: Date): Promise<number> {
    const { count } = await this.uow.client.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: before } }, { revokedAt: { lt: before } }] },
    });
    return count;
  }
}
