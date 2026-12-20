import { Controller, Get, Post, Patch, Delete, Param, Body, ParseUUIDPipe } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import {
  createInstallmentPurchaseSchema,
  updateInstallmentPurchaseSchema,
  confirmInstallmentPurchaseSchema,
  bulkUpdateInstallmentTransactionsSchema,
  bulkDeleteInstallmentTransactionsSchema,
  rescheduleInstallmentPurchaseSchema,
  type CreateInstallmentPurchaseInput,
  type UpdateInstallmentPurchaseInput,
  type ConfirmInstallmentPurchaseInput,
  type BulkUpdateInstallmentTransactionsInput,
  type BulkDeleteInstallmentTransactionsInput,
  type RescheduleInstallmentPurchaseInput,
} from "@arcula/shared-validators";
import { ListInstallmentPurchasesUseCase } from "../../application/queries/list-installment-purchases.use-case";
import { CreateInstallmentPurchaseUseCase } from "../../application/commands/create-installment-purchase.use-case";
import { UpdateInstallmentPurchaseUseCase } from "../../application/commands/update-installment-purchase.use-case";
import { DeleteInstallmentPurchaseUseCase } from "../../application/commands/delete-installment-purchase.use-case";
import { ConfirmInstallmentPurchaseUseCase } from "../../application/commands/confirm-installment-purchase.use-case";
import { BulkUpdateInstallmentTransactionsUseCase } from "../../application/commands/bulk-update-installment-transactions.use-case";
import { BulkDeleteInstallmentTransactionsUseCase } from "../../application/commands/bulk-delete-installment-transactions.use-case";
import { RescheduleInstallmentPurchaseUseCase } from "../../application/commands/reschedule-installment-purchase.use-case";

@Controller("installment-purchases")
export class InstallmentsController {
  constructor(
    private readonly listPurchases: ListInstallmentPurchasesUseCase,
    private readonly createPurchase: CreateInstallmentPurchaseUseCase,
    private readonly updatePurchase: UpdateInstallmentPurchaseUseCase,
    private readonly deletePurchase: DeleteInstallmentPurchaseUseCase,
    private readonly confirmPurchase: ConfirmInstallmentPurchaseUseCase,
    private readonly bulkUpdateTransactions: BulkUpdateInstallmentTransactionsUseCase,
    private readonly bulkDeleteTransactions: BulkDeleteInstallmentTransactionsUseCase,
    private readonly reschedulePurchase: RescheduleInstallmentPurchaseUseCase,
  ) {}

  @Get()
  findAll(@CurrentUserId() userId: string) {
    return this.listPurchases.execute(userId);
  }

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createInstallmentPurchaseSchema))
    body: CreateInstallmentPurchaseInput,
  ) {
    return this.createPurchase.execute(userId, body);
  }

  @Post(":id/confirm")
  confirm(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(confirmInstallmentPurchaseSchema))
    body: ConfirmInstallmentPurchaseInput,
  ) {
    return this.confirmPurchase.execute(id, userId, body);
  }

  @Post(":id/reschedule")
  reschedule(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(rescheduleInstallmentPurchaseSchema))
    body: RescheduleInstallmentPurchaseInput,
  ) {
    return this.reschedulePurchase.execute(id, userId, body);
  }

  @Patch(":id/transactions")
  bulkUpdate(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(bulkUpdateInstallmentTransactionsSchema))
    body: BulkUpdateInstallmentTransactionsInput,
  ) {
    return this.bulkUpdateTransactions.execute(id, userId, body);
  }

  // A POST rather than a DELETE: the selector travels in the body, and DELETE
  // with a body is unreliable through proxies and fetch clients alike.
  @Post(":id/transactions/bulk-delete")
  bulkDelete(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(bulkDeleteInstallmentTransactionsSchema))
    body: BulkDeleteInstallmentTransactionsInput,
  ) {
    return this.bulkDeleteTransactions.execute(id, userId, body);
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateInstallmentPurchaseSchema))
    body: UpdateInstallmentPurchaseInput,
  ) {
    return this.updatePurchase.execute(id, userId, body);
  }

  @Delete(":id")
  remove(@CurrentUserId() userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.deletePurchase.execute(id, userId);
  }
}
