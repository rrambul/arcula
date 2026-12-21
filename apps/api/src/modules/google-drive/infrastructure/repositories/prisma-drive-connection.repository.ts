import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { AppLocale } from "../../../../shared/domain/locale";
import type { IDriveConnectionRepository } from "../../domain/repositories/drive-connection.repository.interface";
import type { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";
import { DriveMapper } from "../mappers/drive.mapper";
import { DriveCipher } from "../services/drive-cipher";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaDriveConnectionRepository implements IDriveConnectionRepository {
  constructor(
    private readonly uow: PrismaUnitOfWork,
    private readonly cipher: DriveCipher,
  ) {}

  async findByUserId(userId: string): Promise<DriveConnectionEntity | null> {
    const raw = await this.uow.client.googleDriveConnection.findUnique({ where: { userId } });
    return raw ? DriveMapper.connectionToDomain(raw) : null;
  }

  async findRefreshToken(connectionId: string): Promise<string | null> {
    const raw = await this.uow.client.googleDriveConnection.findUnique({
      where: { id: connectionId },
      select: { refreshToken: true },
    });
    if (!raw) return null;
    try {
      return this.cipher.decryptToken(raw.refreshToken);
    } catch {
      return null;
    }
  }

  async save(data: {
    userId: string;
    googleEmail: string;
    refreshToken: string;
    locale: AppLocale;
    folderId: string | null;
  }): Promise<DriveConnectionEntity> {
    const fields = {
      googleEmail: data.googleEmail,
      refreshToken: this.cipher.encryptToken(data.refreshToken),
      locale: data.locale,
      folderId: data.folderId,
      status: "ACTIVE" as const,
      lastError: null,
    };
    const raw = await this.uow.client.googleDriveConnection.upsert({
      where: { userId: data.userId },
      create: { userId: data.userId, ...fields },
      update: fields,
    });
    return DriveMapper.connectionToDomain(raw);
  }

  async update(userId: string, data: { autoSync: boolean }): Promise<DriveConnectionEntity | null> {
    const raw = await nullIfMissing(
      this.uow.client.googleDriveConnection.update({ where: { userId }, data }),
    );
    return raw && DriveMapper.connectionToDomain(raw);
  }

  async record(
    connectionId: string,
    data: Partial<{
      folderId: string;
      status: "REVOKED";
      lastSyncedAt: Date;
      lastError: string | null;
    }>,
  ): Promise<void> {
    await this.uow.client.googleDriveConnection.updateMany({ where: { id: connectionId }, data });
  }

  async delete(userId: string): Promise<void> {
    await this.uow.client.googleDriveConnection.deleteMany({ where: { userId } });
  }

  async findAutoSyncUserIds(): Promise<string[]> {
    const rows = await this.uow.client.googleDriveConnection.findMany({
      where: { autoSync: true, status: "ACTIVE" },
      select: { userId: true },
      orderBy: { lastSyncedAt: { sort: "asc", nulls: "first" } },
    });
    return rows.map((row) => row.userId);
  }

  async claimSync(userId: string, now: Date, until: Date): Promise<boolean> {
    const { count } = await this.uow.client.googleDriveConnection.updateMany({
      where: {
        userId,
        status: "ACTIVE",
        OR: [{ syncLockedUntil: null }, { syncLockedUntil: { lt: now } }],
      },
      data: { syncLockedUntil: until },
    });
    return count === 1;
  }

  async releaseSync(userId: string, until: Date): Promise<void> {
    await this.uow.client.googleDriveConnection.updateMany({
      where: { userId, syncLockedUntil: until },
      data: { syncLockedUntil: null },
    });
  }
}
