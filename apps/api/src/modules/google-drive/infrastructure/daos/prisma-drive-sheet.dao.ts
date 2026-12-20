import { Injectable } from "@nestjs/common";
import { getMonthRange, parseMonthString } from "@arcula/shared-utils";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IDriveSheetDao,
  MonthFingerprintSource,
  SheetTransactionRow,
} from "../../application/daos/drive-sheet.dao.interface";

@Injectable()
export class PrismaDriveSheetDao implements IDriveSheetDao {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async getMonthFingerprints(userId: string): Promise<MonthFingerprintSource[]> {
    // `date` is a date-only column, so to_char buckets it by calendar month
    // with no timezone involved. The names are hashed rather than the joined
    // rows' updated_at, which also moves on fields the sheet never shows.
    // chr(31)/chr(30) can't appear in a name, so no two rows hash alike by
    // accident, and a deleted card or goal reads as an empty name.
    const rows = await this.uow.client.$queryRaw<
      { month: string; count: number; total: string; latest_update: Date; names: string }[]
    >`
      SELECT to_char(t."date", 'YYYY-MM') AS month,
             count(*)::int AS count,
             sum(t."amount")::text AS total,
             max(t."updated_at") AS latest_update,
             md5(string_agg(
               c."name" || chr(31) || coalesce(cc."name", '') || chr(31) || coalesce(f."name", ''),
               chr(30) ORDER BY t."id"
             )) AS names
      FROM "transactions" t
      JOIN "categories" c ON c."id" = t."category_id"
      LEFT JOIN "credit_cards" cc ON cc."id" = t."credit_card_id"
      LEFT JOIN "funds" f ON f."id" = t."fund_id"
      WHERE t."user_id" = ${userId}::uuid
      GROUP BY 1`;
    return rows.map((row) => ({
      month: row.month,
      count: row.count,
      total: row.total,
      latestUpdate: row.latest_update,
      names: row.names,
    }));
  }

  async getMonthRows(userId: string, month: string): Promise<SheetTransactionRow[]> {
    const { year, month: monthNumber } = parseMonthString(month);
    const { start, end } = getMonthRange(year, monthNumber);
    const rows = await this.uow.client.transaction.findMany({
      where: { userId, date: { gte: start, lte: end } },
      include: {
        category: { select: { name: true } },
        creditCard: { select: { name: true } },
        fund: { select: { name: true } },
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    });
    return rows.map((row) => ({
      date: row.date,
      title: row.title,
      description: row.description,
      categoryName: row.category.name,
      type: row.type,
      status: row.status,
      amount: Number(row.amount),
      creditCardName: row.creditCard?.name ?? null,
      fundName: row.fund?.name ?? null,
      tags: row.tags,
      linkedTo:
        row.investmentId || row.investmentMovementId
          ? "investment"
          : row.fundContributionId
            ? "goal"
            : null,
    }));
  }
}
