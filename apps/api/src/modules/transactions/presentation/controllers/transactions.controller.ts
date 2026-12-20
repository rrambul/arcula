import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionQuerySchema,
  copyMonthSchema,
  bulkUpdateTransactionStatusSchema,
  type CreateTransactionInput,
  type UpdateTransactionInput,
  type TransactionQuery,
  type CopyMonthInput,
  type BulkUpdateTransactionStatusInput,
} from "@arcula/shared-validators";
import { ListTransactionsUseCase } from "../../application/queries/list-transactions.use-case";
import { CreateTransactionUseCase } from "../../application/commands/create-transaction.use-case";
import { UpdateTransactionUseCase } from "../../application/commands/update-transaction.use-case";
import { DeleteTransactionUseCase } from "../../application/commands/delete-transaction.use-case";
import { DeleteRecurringGroupUseCase } from "../../application/commands/delete-recurring-group.use-case";
import { CopyMonthUseCase } from "../../application/commands/copy-month.use-case";
import { BulkUpdateTransactionStatusUseCase } from "../../application/commands/bulk-update-transaction-status.use-case";

@Controller("transactions")
export class TransactionsController {
  constructor(
    private readonly listTransactions: ListTransactionsUseCase,
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly updateTransaction: UpdateTransactionUseCase,
    private readonly deleteTransaction: DeleteTransactionUseCase,
    private readonly deleteRecurringGroup: DeleteRecurringGroupUseCase,
    private readonly copyMonth: CopyMonthUseCase,
    private readonly bulkUpdateStatus: BulkUpdateTransactionStatusUseCase,
  ) {}

  @Get()
  findAll(
    @CurrentUserId() userId: string,
    @Query(new ZodValidationPipe(transactionQuerySchema)) query: TransactionQuery,
  ) {
    return this.listTransactions.execute(userId, query);
  }

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createTransactionSchema)) body: CreateTransactionInput,
  ) {
    return this.createTransaction.execute(userId, body);
  }

  @Post("copy-month")
  copyToMonth(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(copyMonthSchema)) body: CopyMonthInput,
  ) {
    return this.copyMonth.execute(userId, body);
  }

  // Declared before ":id" so "status" is never parsed as a transaction id.
  @Patch("status")
  updateStatuses(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(bulkUpdateTransactionStatusSchema))
    body: BulkUpdateTransactionStatusInput,
  ) {
    return this.bulkUpdateStatus.execute(userId, body);
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTransactionSchema)) body: UpdateTransactionInput,
  ) {
    return this.updateTransaction.execute(id, userId, body);
  }

  @Delete("recurring/:recurringGroupId")
  removeRecurringGroup(
    @CurrentUserId() userId: string,
    @Param("recurringGroupId", ParseUUIDPipe) recurringGroupId: string,
  ) {
    return this.deleteRecurringGroup.execute(recurringGroupId, userId);
  }

  @Delete(":id")
  remove(@CurrentUserId() userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.deleteTransaction.execute(id, userId);
  }
}
