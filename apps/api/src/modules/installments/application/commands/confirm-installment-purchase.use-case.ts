import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ConfirmInstallmentPurchaseInput } from "@arcula/shared-validators";
import { buildInstallmentSchedule } from "@arcula/shared-utils";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { todayUtcMs } from "../installment-children";

/**
 * Turns a purchase the user was considering into one they actually made.
 *
 * Plans slip, so the confirmation can re-anchor the schedule to the real
 * purchase date rather than making the user delete and rebuild the plan. All the
 * parcelas move together — nothing is paid on a planned purchase, so there is no
 * paid history to preserve.
 */
@Injectable()
export class ConfirmInstallmentPurchaseUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
  ) {}

  async execute(id: string, userId: string, input: ConfirmInstallmentPurchaseInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Installment purchase not found");
    if (!existing.isPlanned) {
      throw new BadRequestException("This purchase is already confirmed");
    }

    const firstInstallmentDate = input.firstInstallmentDate ?? existing.firstInstallmentDate;
    const reanchored = firstInstallmentDate.getTime() !== existing.firstInstallmentDate.getTime();

    const schedule = reanchored
      ? buildInstallmentSchedule(
          existing.totalAmount,
          existing.numInstallments,
          firstInstallmentDate,
        )
      : null;

    const todayUtc = todayUtcMs();
    // Confirming on its own changes nothing about the parcelas — they were
    // already the real schedule. Only a moved date or a request to settle the
    // elapsed ones is worth writing.
    const rewritingChildren = reanchored || Boolean(input.markElapsedAsPaid);

    return this.uow.run(async () => {
      // Claim the purchase before touching its parcelas. The conditional write
      // locks the row, so a second confirm sent at the same time (a double
      // click) waits here, then finds it no longer planned and rolls back
      // instead of rewriting the schedule a second time.
      const confirmed = await this.repo.updateIfPlanned(id, userId, {
        isPlanned: false,
        ...(reanchored ? { firstInstallmentDate } : {}),
      });
      if (!confirmed) {
        throw new BadRequestException("This purchase is already confirmed");
      }

      if (rewritingChildren) {
        const children = await this.installmentTransactions.findByPurchase(
          id,
          userId,
          "installment",
        );
        await this.installmentTransactions.updateEach(
          userId,
          children.map((child, index) => {
            const date = schedule?.[index]?.date ?? child.date;
            return {
              id: child.id,
              patch: {
                ...(reanchored ? { date } : {}),
                ...(input.markElapsedAsPaid && date.getTime() < todayUtc
                  ? { status: "PAID" as const }
                  : {}),
              },
            };
          }),
        );
      }

      return confirmed.toPlain();
    });
  }
}
