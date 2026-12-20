import type { InstallmentPurchase as PrismaInstallmentPurchase } from "@arcula/database";
import { InstallmentPurchaseEntity } from "../../domain/entities/installment-purchase.entity";

export const InstallmentPurchaseMapper = {
  toDomain: (raw: PrismaInstallmentPurchase): InstallmentPurchaseEntity => {
    return new InstallmentPurchaseEntity({
      id: raw.id,
      userId: raw.userId,
      creditCardId: raw.creditCardId,
      fundId: raw.fundId,
      title: raw.title,
      description: raw.description,
      totalAmount: Number(raw.totalAmount),
      numInstallments: raw.numInstallments,
      firstInstallmentDate: raw.firstInstallmentDate,
      isPlanned: raw.isPlanned,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
