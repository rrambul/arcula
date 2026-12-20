import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../../transactions/domain/repositories/transaction.repository.interface";
import { CATEGORY_USAGE_DAO, type ICategoryUsageDao } from "../daos/category-usage.dao.interface";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";

@Injectable()
export class DeleteCategoryUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    @Inject(CATEGORY_USAGE_DAO)
    private readonly usageDao: ICategoryUsageDao,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
  ) {}

  /**
   * Deletes a category. A category still in use can't simply go (the foreign
   * key keeps every transaction filed under a category), so its transactions
   * move to `moveTo`, of the same type, in the same unit of work as the
   * delete. Without `moveTo`, a category in use answers 409 with the count.
   */
  async execute(id: string, userId: string, moveTo?: string): Promise<void> {
    const existing = await this.categoryRepo.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new NotFoundException("Category not found");
    }

    if (moveTo === undefined) {
      const transactionCount = await this.usageDao.countForCategory(id, userId);
      if (transactionCount > 0) {
        throw new ConflictException({ message: "Category is in use", transactionCount });
      }
      await this.categoryRepo.delete(id, userId);
      return;
    }

    if (moveTo === id) {
      throw new BadRequestException("Choose another category to move the transactions to");
    }
    const target = await this.categoryRepo.findByIdAndUserId(moveTo, userId);
    if (!target) {
      throw new NotFoundException("Category not found");
    }
    if (target.type !== existing.type) {
      throw new BadRequestException("Transactions can only move to a category of the same type");
    }

    await this.uow.run(async () => {
      await this.transactionRepo.reassignCategory(id, moveTo, userId);
      await this.categoryRepo.delete(id, userId);
    });
  }
}
