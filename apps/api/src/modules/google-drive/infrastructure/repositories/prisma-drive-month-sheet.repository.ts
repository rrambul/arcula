import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { IDriveMonthSheetRepository } from "../../domain/repositories/drive-month-sheet.repository.interface";
import type { DriveMonthSheetEntity } from "../../domain/entities/drive-month-sheet.entity";
import { DriveMapper } from "../mappers/drive.mapper";

@Injectable()
export class PrismaDriveMonthSheetRepository implements IDriveMonthSheetRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByConnectionId(connectionId: string): Promise<DriveMonthSheetEntity[]> {
    const rows = await this.uow.client.driveMonthSheet.findMany({
      where: { connectionId },
      orderBy: { month: "asc" },
    });
    return rows.map(DriveMapper.monthSheetToDomain);
  }

  countByConnectionId(connectionId: string): Promise<number> {
    return this.uow.client.driveMonthSheet.count({ where: { connectionId } });
  }

  async save(data: {
    userId: string;
    connectionId: string;
    month: string;
    spreadsheetId: string;
    fingerprint: string;
    syncedAt: Date;
  }): Promise<void> {
    const { userId, month, ...fields } = data;
    await this.uow.client.driveMonthSheet.upsert({
      where: { userId_month: { userId, month } },
      create: data,
      update: fields,
    });
  }

  async deleteAllByConnectionId(connectionId: string): Promise<void> {
    await this.uow.client.driveMonthSheet.deleteMany({ where: { connectionId } });
  }
}
