import { Injectable } from "@nestjs/common";
import { TRANSACTION_STATUS_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  IInstallmentPurchaseRepository,
  InstallmentPurchasePatch,
  InstallmentPurchaseWithTransactions,
  NewInstallmentPurchase,
} from "../../domain/repositories/installment-purchase.repository.interface";
import type { InstallmentPurchaseEntity } from "../../domain/entities/installment-purchase.entity";
import { InstallmentPurchaseMapper } from "../mappers/installment-purchase.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaInstallmentPurchaseRepository implements IInstallmentPurchaseRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<InstallmentPurchaseEntity[]> {
    const records = await this.uow.client.installmentPurchase.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return records.map(InstallmentPurchaseMapper.toDomain);
  }

  async findAllWithTransactions(userId: string): Promise<InstallmentPurchaseWithTransactions[]> {
    const records = await this.uow.client.installmentPurchase.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        transactions: {
          orderBy: { installmentNumber: "asc" },
          select: {
            id: true,
            installmentNumber: true,
            amount: true,
            date: true,
            status: true,
            title: true,
          },
        },
      },
    });
    return records.map(({ transactions, ...purchase }) => ({
      purchase: InstallmentPurchaseMapper.toDomain(purchase),
      transactions: transactions.map((t) => ({
        id: t.id,
        installmentNumber: t.installmentNumber,
        amount: Number(t.amount),
        date: t.date,
        status: TRANSACTION_STATUS_FROM_DB[t.status],
        title: t.title,
      })),
    }));
  }

  async findByIdAndUserId(id: string, userId: string): Promise<InstallmentPurchaseEntity | null> {
    const record = await this.uow.client.installmentPurchase.findFirst({
      where: { id, userId },
    });
    return record ? InstallmentPurchaseMapper.toDomain(record) : null;
  }

  async create(data: NewInstallmentPurchase): Promise<InstallmentPurchaseEntity> {
    const record = await this.uow.client.installmentPurchase.create({ data });
    return InstallmentPurchaseMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.installmentPurchase.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }

  async update(
    id: string,
    userId: string,
    data: InstallmentPurchasePatch,
  ): Promise<InstallmentPurchaseEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.installmentPurchase.update({
        where: { id, userId },
        data,
      }),
    );
    return record && InstallmentPurchaseMapper.toDomain(record);
  }

  async createMany(rows: Array<NewInstallmentPurchase & { id: string }>): Promise<void> {
    await this.uow.client.installmentPurchase.createMany({ data: rows });
  }

  async updateIfPlanned(
    id: string,
    userId: string,
    data: InstallmentPurchasePatch,
  ): Promise<InstallmentPurchaseEntity | null> {
    const { count } = await this.uow.client.installmentPurchase.updateMany({
      where: { id, userId, isPlanned: true },
      data,
    });
    if (count === 0) return null;
    return this.findByIdAndUserId(id, userId);
  }
}
