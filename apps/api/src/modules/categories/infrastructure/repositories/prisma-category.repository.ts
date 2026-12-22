import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { ICategoryRepository } from "../../domain/repositories/category.repository.interface";
import type { CategoryEntity } from "../../domain/entities/category.entity";
import { CategoryMapper } from "../mappers/category.mapper";
import type { CategoryType } from "@arcula/shared-types";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaCategoryRepository implements ICategoryRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<CategoryEntity[]> {
    const records = await this.uow.client.category.findMany({
      where: { userId },
      orderBy: { name: "asc" },
    });
    return records.map(CategoryMapper.toDomain);
  }

  async findByIdAndUserId(id: string, userId: string): Promise<CategoryEntity | null> {
    const record = await this.uow.client.category.findFirst({
      where: { id, userId },
    });
    return record ? CategoryMapper.toDomain(record) : null;
  }

  async findByUserIdAndType(userId: string, type: CategoryType): Promise<CategoryEntity[]> {
    const records = await this.uow.client.category.findMany({
      where: { userId, type },
      orderBy: { name: "asc" },
    });
    return records.map(CategoryMapper.toDomain);
  }

  async create(data: {
    userId: string;
    name: string;
    type: CategoryType;
    icon: string | null;
    color: string | null;
  }): Promise<CategoryEntity> {
    const record = await this.uow.client.category.create({ data });
    return CategoryMapper.toDomain(record);
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      type: CategoryType;
      icon: string | null;
      color: string | null;
      budgetGroupId: null;
      starterKey: null;
    }>,
  ): Promise<CategoryEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.category.update({
        where: { id, userId },
        data,
      }),
    );
    return record && CategoryMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(
        this.uow.client.category.delete({
          where: { id, userId },
        }),
      )) !== null
    );
  }

  async createMany(
    data: Array<{
      userId: string;
      name: string;
      type: CategoryType;
      icon: string | null;
      color: string | null;
      starterKey?: string | null;
    }>,
  ): Promise<void> {
    await this.uow.client.category.createMany({ data });
  }

  async renameMany(userId: string, renames: Array<{ id: string; name: string }>): Promise<void> {
    if (renames.length === 0) return;
    await this.uow.batch((db) =>
      renames.map(({ id, name }) =>
        db.category.updateMany({ where: { id, userId }, data: { name } }),
      ),
    );
  }
}
