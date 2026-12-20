import type {
  Transaction as PrismaTransaction,
  InstallmentPurchase,
  CreditCard,
} from "@arcula/database";
import { TransactionEntity } from "../../domain/entities/transaction.entity";
import {
  TRANSACTION_STATUS_FROM_DB,
  TRANSACTION_TYPE_FROM_DB,
} from "../../../../infrastructure/prisma/enum-mapping";

type TransactionWithRelations = PrismaTransaction & {
  installmentPurchase?: (InstallmentPurchase & { creditCard?: CreditCard | null }) | null;
};

export const TransactionMapper = {
  toDomain: (raw: TransactionWithRelations): TransactionEntity => {
    const creditCardName = raw.installmentPurchase?.creditCard?.name ?? null;

    return new TransactionEntity({
      id: raw.id,
      userId: raw.userId,
      categoryId: raw.categoryId,
      creditCardId: raw.creditCardId,
      installmentPurchaseId: raw.installmentPurchaseId,
      installmentNumber: raw.installmentNumber,
      recurringGroupId: raw.recurringGroupId,
      recurrenceFrequency: raw.recurrenceFrequency,
      tags: raw.tags,
      fundId: raw.fundId,
      investmentId: raw.investmentId ?? null,
      investmentMovementId: raw.investmentMovementId ?? null,
      fundContributionId: raw.fundContributionId ?? null,
      creditCardName,
      installmentIsPlanned: raw.installmentPurchase?.isPlanned ?? false,
      title: raw.title,
      description: raw.description,
      amount: Number(raw.amount),
      date: raw.date,
      type: TRANSACTION_TYPE_FROM_DB[raw.type],
      status: TRANSACTION_STATUS_FROM_DB[raw.status],
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
