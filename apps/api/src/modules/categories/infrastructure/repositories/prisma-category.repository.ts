import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { ICategoryRepository } from "../../domain/repositories/category.repository.interface";
import type { CategoryEntity } from "../../domain/entities/category.entity";
import { CategoryMapper } from "../mappers/category.mapper";
import type { CategoryType } from "@arcula/shared-types";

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
    }>,
  ): Promise<CategoryEntity> {
    const record = await this.uow.client.category.update({
      where: { id, userId },
      data,
    });
    return CategoryMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.uow.client.category.delete({
      where: { id, userId },
    });
  }

  async createMany(
    data: Array<{
      userId: string;
      name: string;
      type: CategoryType;
      icon: string | null;
      color: string | null;
    }>,
  ): Promise<void> {
    await this.uow.client.category.createMany({ data });
  }
}
