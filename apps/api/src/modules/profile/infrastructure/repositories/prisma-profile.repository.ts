import { Injectable } from "@nestjs/common";
import type { Profile as PrismaProfile } from "@arcula/database";
import type { UpdateProfileInput } from "@arcula/shared-validators";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";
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

  async update(id: string, data: UpdateProfileInput): Promise<ProfileRecord | null> {
    const row = await nullIfMissing(this.uow.client.profile.update({ where: { id }, data }));
    return row && toRecord(row);
  }
}
