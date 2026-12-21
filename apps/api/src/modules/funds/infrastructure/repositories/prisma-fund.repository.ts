import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { LinkedTransactionsService } from "../../../../infrastructure/ledger/linked-transactions.service";
import type {
  IFundRepository,
  WriteOptions,
} from "../../domain/repositories/fund.repository.interface";
import type { FundEntity } from "../../domain/entities/fund.entity";
import { FundMapper } from "../mappers/fund.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaFundRepository implements IFundRepository {
  constructor(
    private readonly uow: PrismaUnitOfWork,
    private readonly ledger: LinkedTransactionsService,
  ) {}

  async findAllByUserId(userId: string): Promise<FundEntity[]> {
    const records = await this.uow.client.fund.findMany({
      where: { userId, parentId: null },
      orderBy: { date: "desc" },
      include: { contributions: { orderBy: { date: "asc" } } },
    });
    return records.map(FundMapper.toDomain);
  }

  async findByIdAndUserId(id: string, userId: string): Promise<FundEntity | null> {
    const record = await this.uow.client.fund.findFirst({
      where: { id, userId },
      include: { contributions: { orderBy: { date: "asc" } } },
    });
    return record ? FundMapper.toDomain(record) : null;
  }

  async create(
    data: {
      userId: string;
      name: string;
      description: string | null;
      amount: number;
      targetAmount: number | null;
      deadline: Date | null;
      categoryId: string | null;
      isPlanned: boolean;
      date: Date;
    },
    options: WriteOptions = {},
  ): Promise<FundEntity> {
    // The opening amount is the first deposit: it lands in the month as a
    // linked transaction, created together with the goal.
    const record = await this.uow.transaction(async (db) => {
      const created = await db.fund.create({
        data,
        include: { contributions: true },
      });
      await this.ledger.recordFundDeposit(db, {
        userId: data.userId,
        fundRowId: created.id,
        name: data.name,
        amount: data.amount,
        date: data.date,
        isPlanned: data.isPlanned,
        locale: options.locale,
      });
      return created;
    });
    return FundMapper.toDomain(record);
  }

  async createContribution(
    data: {
      userId: string;
      parentId: string;
      amount: number;
      date: Date;
      isPlanned: boolean;
    },
    options: WriteOptions = {},
  ): Promise<FundEntity | null> {
    const updated = await this.uow.transaction(async (db) => {
      // Get the parent to copy name/description/categoryId
      const parent = await db.fund.findFirst({
        where: { id: data.parentId, userId: data.userId },
      });
      if (!parent) return null;

      // Create the contribution as a child record
      const child = await db.fund.create({
        data: {
          userId: data.userId,
          parentId: data.parentId,
          name: parent.name,
          description: parent.description,
          amount: data.amount,
          categoryId: parent.categoryId,
          isPlanned: data.isPlanned,
          date: data.date,
        },
      });

      // The deposit is money that left the account: one linked transaction.
      await this.ledger.recordFundDeposit(db, {
        userId: data.userId,
        fundRowId: child.id,
        name: parent.name,
        amount: data.amount,
        date: data.date,
        isPlanned: data.isPlanned,
        locale: options.locale,
      });

      // Return the parent with updated contributions
      return db.fund.findUniqueOrThrow({
        where: { id: data.parentId },
        include: { contributions: { orderBy: { date: "asc" } } },
      });
    });
    return updated && FundMapper.toDomain(updated);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      description: string | null;
      amount: number;
      targetAmount: number | null;
      deadline: Date | null;
      categoryId: string | null;
      date: Date;
      isPlanned?: boolean;
    }>,
  ): Promise<FundEntity | null> {
    const record = await this.uow.transaction(async (db) => {
      const updated = await nullIfMissing(
        db.fund.update({
          where: { id, userId },
          data,
          include: { contributions: { orderBy: { date: "asc" } } },
        }),
      );
      if (!updated) return null;
      // The row's own deposit follows its amount, date and state; a renamed
      // goal also re-titles every contribution's transaction, which carry the
      // goal's name rather than their own.
      const touchesLedger =
        data.name !== undefined ||
        data.amount !== undefined ||
        data.date !== undefined ||
        data.isPlanned !== undefined;
      if (touchesLedger) {
        await this.ledger.syncFundDeposit(db, {
          userId,
          fundRowId: updated.id,
          name: updated.name,
          amount: Number(updated.amount),
          date: updated.date,
          isPlanned: updated.isPlanned,
        });
      }
      if (data.name !== undefined && updated.parentId === null) {
        await this.ledger.retitleFundDeposits(db, userId, updated.id, updated.name);
      }
      return updated;
    });
    return record && FundMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.fund.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }

  async sumSpentByFund(userId: string, fundIds: string[]): Promise<Map<string, number>> {
    // Sum spending per fund in a single grouped query rather than one
    // aggregate per fund (previously N+1 round-trips).
    const grouped = await this.uow.client.transaction.groupBy({
      by: ["fundId"],
      where: { userId, fundId: { in: fundIds } },
      _sum: { amount: true },
    });
    return new Map(
      grouped.flatMap((g) => (g.fundId ? [[g.fundId, Number(g._sum.amount ?? 0)] as const] : [])),
    );
  }
}
