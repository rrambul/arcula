import { Injectable } from "@nestjs/common";
import { MOVEMENT_TYPE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { LinkedTransactionsService } from "../../../../infrastructure/ledger/linked-transactions.service";
import type {
  CreateOptions,
  IInvestmentRepository,
  WriteOptions,
} from "../../domain/repositories/investment.repository.interface";
import type { InvestmentEntity } from "../../domain/entities/investment.entity";
import { InvestmentMapper } from "../mappers/investment.mapper";
import type { InvestmentType, Liquidity, BenchmarkType } from "@arcula/shared-types";
import { MovementType } from "@arcula/shared-types";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaInvestmentRepository implements IInvestmentRepository {
  constructor(
    private readonly uow: PrismaUnitOfWork,
    private readonly ledger: LinkedTransactionsService,
  ) {}

  async findAllByUserId(userId: string): Promise<InvestmentEntity[]> {
    const records = await this.uow.client.investment.findMany({
      where: { userId, parentId: null },
      orderBy: { date: "desc" },
      include: { movements: { orderBy: { date: "asc" } } },
    });
    return records.map((record) => InvestmentMapper.toDomain(record));
  }

  async findByIdAndUserId(id: string, userId: string): Promise<InvestmentEntity | null> {
    const record = await this.uow.client.investment.findFirst({
      where: { id, userId },
      include: { movements: { orderBy: { date: "asc" } } },
    });
    return record ? InvestmentMapper.toDomain(record) : null;
  }

  async create(
    data: {
      userId: string;
      name: string;
      type: InvestmentType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
      currentValue: number | null;
      valueUpdatedAt: Date | null;
      targetValue: number | null;
      institution: string | null;
      maturityDate: Date | null;
      liquidity: Liquidity | null;
      quantity: number | null;
      unitPrice: number | null;
      benchmarkType: BenchmarkType | null;
      benchmarkValue: number | null;
    },
    options: CreateOptions = {},
  ): Promise<InvestmentEntity> {
    // The opening amount is money that left the account: it lands in the month
    // as a linked transaction, created together with the investment. Unless the
    // user says it never passed through the account (a cashback, a bonus).
    const record = await this.uow.transaction(async (db) => {
      const created = await db.investment.create({
        data,
        include: { movements: true },
      });
      if (options.recordTransaction !== false) {
        await this.ledger.recordInvestment(db, {
          userId: data.userId,
          investmentId: created.id,
          name: data.name,
          amount: data.amount,
          date: data.date,
          isPlanned: data.isPlanned,
          locale: options.locale,
        });
      }
      return created;
    });
    return InvestmentMapper.toDomain(record);
  }

  async createMovement(
    data: {
      userId: string;
      investmentId: string;
      type: MovementType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
    },
    options: CreateOptions = {},
  ): Promise<InvestmentEntity> {
    const updated = await this.uow.transaction(async (db) => {
      const movement = await db.investmentMovement.create({
        data,
        include: { investment: { select: { name: true } } },
      });
      if (options.recordTransaction !== false) {
        await this.ledger.recordMovement(db, {
          userId: data.userId,
          movementId: movement.id,
          investmentName: movement.investment.name,
          type: data.type,
          amount: data.amount,
          date: data.date,
          isPlanned: data.isPlanned,
          locale: options.locale,
        });
      }
      return db.investment.findUniqueOrThrow({
        where: { id: data.investmentId },
        include: { movements: { orderBy: { date: "asc" } } },
      });
    });
    return InvestmentMapper.toDomain(updated);
  }

  async updateMovement(
    movementId: string,
    userId: string,
    data: Partial<{
      type: MovementType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
    }>,
    options: WriteOptions = {},
  ): Promise<InvestmentEntity | null> {
    const updated = await this.uow.transaction(async (db) => {
      const before = await db.investmentMovement.findFirst({
        where: { id: movementId, userId },
        select: { type: true },
      });
      const movement = await nullIfMissing(
        db.investmentMovement.update({
          where: { id: movementId, userId },
          data,
          include: { investment: { select: { name: true } } },
        }),
      );
      if (!movement) return null;
      await this.ledger.syncMovement(
        db,
        {
          userId,
          movementId: movement.id,
          investmentName: movement.investment.name,
          type: MOVEMENT_TYPE_FROM_DB[movement.type],
          amount: Number(movement.amount),
          date: movement.date,
          isPlanned: movement.isPlanned,
          locale: options.locale,
        },
        { typeChanged: before?.type !== movement.type },
      );
      return db.investment.findUniqueOrThrow({
        where: { id: movement.investmentId },
        include: { movements: { orderBy: { date: "asc" } } },
      });
    });
    return updated && InvestmentMapper.toDomain(updated);
  }

  async deleteMovement(movementId: string, userId: string): Promise<boolean> {
    const { count } = await this.uow.client.investmentMovement.deleteMany({
      where: { id: movementId, userId },
    });
    return count === 1;
  }

  async findMovementById(
    movementId: string,
    userId: string,
  ): Promise<{ id: string; investmentId: string } | null> {
    return this.uow.client.investmentMovement.findFirst({
      where: { id: movementId, userId },
      select: { id: true, investmentId: true },
    });
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      type: InvestmentType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
      currentValue: number | null;
      valueUpdatedAt: Date | null;
      targetValue: number | null;
      institution: string | null;
      maturityDate: Date | null;
      liquidity: Liquidity | null;
      quantity: number | null;
      unitPrice: number | null;
      benchmarkType: BenchmarkType | null;
      benchmarkValue: number | null;
    }>,
  ): Promise<InvestmentEntity | null> {
    const record = await this.uow.transaction(async (db) => {
      const updated = await nullIfMissing(
        db.investment.update({
          where: { id, userId },
          data,
          include: { movements: { orderBy: { date: "asc" } } },
        }),
      );
      if (!updated) return null;
      const touchesLedger =
        data.name !== undefined ||
        data.amount !== undefined ||
        data.date !== undefined ||
        data.isPlanned !== undefined;
      if (touchesLedger) {
        await this.ledger.syncInvestment(db, {
          userId,
          investmentId: updated.id,
          name: updated.name,
          amount: Number(updated.amount),
          date: updated.date,
          isPlanned: updated.isPlanned,
        });
      }
      if (data.name !== undefined) {
        await this.ledger.retitleInvestment(db, userId, updated.id, updated.name);
      }
      return updated;
    });
    return record && InvestmentMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.investment.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }
}
