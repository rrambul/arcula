import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IImportPreviewDao,
  ImportExistingTransactionRow,
} from "../../application/daos/import-preview.dao.interface";

@Injectable()
export class PrismaImportPreviewDao implements IImportPreviewDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async listTransactionsInRange(
    userId: string,
    { start, end }: { start: Date; end: Date },
  ): Promise<ImportExistingTransactionRow[]> {
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, date: { gte: start, lte: end } },
      select: { date: true, amount: true, title: true },
    });
    return rows.map((t) => ({ date: t.date, amount: Number(t.amount), title: t.title }));
  }
}
