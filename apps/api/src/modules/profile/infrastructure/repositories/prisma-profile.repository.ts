import { Injectable } from "@nestjs/common";
import type { Profile as PrismaProfile } from "@arcula/database";
import type { UpdateProfileInput } from "@arcula/shared-validators";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IProfileRepository,
  ProfileRecord,
} from "../../domain/repositories/profile.repository.interface";

const toRecord = (row: PrismaProfile): ProfileRecord => ({
  id: row.id,
  displayName: row.displayName,
  currency: row.currency,
  onboardedAt: row.onboardedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

@Injectable()
export class PrismaProfileRepository implements IProfileRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findById(id: string): Promise<ProfileRecord | null> {
    const row = await this.uow.client.profile.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async update(id: string, data: UpdateProfileInput): Promise<ProfileRecord> {
    const row = await this.uow.client.profile.update({ where: { id }, data });
    return toRecord(row);
  }

  async delete(id: string): Promise<void> {
    await this.uow.client.profile.deleteMany({ where: { id } });
  }

  async markDeletionRequested(id: string, at: Date): Promise<void> {
    await this.uow.client.profile.update({ where: { id }, data: { deletionRequestedAt: at } });
  }

  async clearDeletionRequested(id: string): Promise<void> {
    await this.uow.client.profile.updateMany({
      where: { id },
      data: { deletionRequestedAt: null },
    });
  }

  async findDeletionRequestedBefore(before: Date): Promise<string[]> {
    const rows = await this.uow.client.profile.findMany({
      where: { deletionRequestedAt: { lt: before } },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }
}
