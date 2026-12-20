import { Module } from "@nestjs/common";
import { CATEGORY_REPOSITORY } from "./domain/repositories/category.repository.interface";
import { PrismaCategoryRepository } from "./infrastructure/repositories/prisma-category.repository";
import { ListCategoriesUseCase } from "./application/queries/list-categories.use-case";
import { CreateCategoryUseCase } from "./application/commands/create-category.use-case";
import { UpdateCategoryUseCase } from "./application/commands/update-category.use-case";
import { DeleteCategoryUseCase } from "./application/commands/delete-category.use-case";
import { SeedDefaultCategoriesUseCase } from "./application/commands/seed-default-categories.use-case";
import { CategoriesController } from "./presentation/controllers/categories.controller";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { TransactionsModule } from "../transactions/transactions.module";
import { CATEGORY_USAGE_DAO } from "./application/daos/category-usage.dao.interface";
import { PrismaCategoryUsageDao } from "./infrastructure/daos/prisma-category-usage.dao";
import { ListCategoryUsageUseCase } from "./application/queries/list-category-usage.use-case";

@Module({
  // Transactions: a category in use moves its transactions before it is deleted.
  imports: [UnitOfWorkModule, TransactionsModule],
  controllers: [CategoriesController],
  providers: [
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
    { provide: CATEGORY_USAGE_DAO, useClass: PrismaCategoryUsageDao },
    ListCategoryUsageUseCase,
    ListCategoriesUseCase,
    CreateCategoryUseCase,
    UpdateCategoryUseCase,
    DeleteCategoryUseCase,
    SeedDefaultCategoriesUseCase,
  ],
  exports: [CATEGORY_REPOSITORY, SeedDefaultCategoriesUseCase, CreateCategoryUseCase],
})
export class CategoriesModule {}
