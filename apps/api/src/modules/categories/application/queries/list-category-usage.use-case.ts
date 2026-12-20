import { Inject, Injectable } from "@nestjs/common";
import type { CategoryUsage } from "@arcula/shared-types";
import { CATEGORY_USAGE_DAO, type ICategoryUsageDao } from "../daos/category-usage.dao.interface";

/** How many transactions each of the user's categories holds; unused ones are left out. */
@Injectable()
export class ListCategoryUsageUseCase {
  constructor(
    @Inject(CATEGORY_USAGE_DAO)
    private readonly usageDao: ICategoryUsageDao,
  ) {}

  execute(userId: string): Promise<CategoryUsage[]> {
    return this.usageDao.countByCategory(userId);
  }
}
