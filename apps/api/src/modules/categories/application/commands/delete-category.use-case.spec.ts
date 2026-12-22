import { ConflictException, NotFoundException } from "@nestjs/common";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";
import { DeleteCategoryUseCase } from "./delete-category.use-case";
import type { ICategoryRepository } from "../../domain/repositories/category.repository.interface";
import type { ICategoryUsageDao } from "../daos/category-usage.dao.interface";
import { CategoryEntity } from "../../domain/entities/category.entity";
import { CategoryType } from "@arcula/shared-types";

const category = (id: string, type = CategoryType.EXPENSE) =>
  new CategoryEntity({
    id,
    userId: "user-123",
    budgetGroupId: null,
    name: id,
    type,
    icon: null,
    color: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

describe("DeleteCategoryUseCase", () => {
  let useCase: DeleteCategoryUseCase;
  let categoryRepo: jest.Mocked<ICategoryRepository>;
  let usageDao: jest.Mocked<ICategoryUsageDao>;
  let transactionRepo: { reassignCategory: jest.Mock };
  let uow: { run: jest.Mock };

  beforeEach(() => {
    categoryRepo = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      findByUserIdAndType: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      renameMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn().mockResolvedValue(true),
    };
    usageDao = { countByCategory: jest.fn(), countForCategory: jest.fn().mockResolvedValue(0) };
    transactionRepo = { reassignCategory: jest.fn().mockResolvedValue(3) };
    uow = { run: jest.fn((work) => work()) };
    useCase = new DeleteCategoryUseCase(categoryRepo, transactionRepo as any, usageDao, uow);
  });

  it("deletes a category no transaction uses", async () => {
    categoryRepo.findByIdAndUserId.mockResolvedValue(category("cat-1"));

    await expect(useCase.execute("cat-1", "user-123")).resolves.toBeUndefined();

    expect(usageDao.countForCategory).toHaveBeenCalledWith("cat-1", "user-123");
    expect(categoryRepo.delete).toHaveBeenCalledWith("cat-1", "user-123");
  });

  it("throws NotFoundException when the category is not the user's", async () => {
    categoryRepo.findByIdAndUserId.mockResolvedValue(null);

    await expect(useCase.execute("cat-1", "user-123")).rejects.toThrow(NotFoundException);
    expect(categoryRepo.delete).not.toHaveBeenCalled();
  });

  it("answers 409 with the count when the category is in use and nothing says where to move", async () => {
    categoryRepo.findByIdAndUserId.mockResolvedValue(category("cat-1"));
    usageDao.countForCategory.mockResolvedValue(23);

    const error = await useCase.execute("cat-1", "user-123").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({ transactionCount: 23 });
    expect(categoryRepo.delete).not.toHaveBeenCalled();
  });

  it("moves the transactions, then deletes, in one unit of work", async () => {
    categoryRepo.findByIdAndUserId
      .mockResolvedValueOnce(category("cat-1"))
      .mockResolvedValueOnce(category("cat-2"));

    await useCase.execute("cat-1", "user-123", "cat-2");

    expect(uow.run).toHaveBeenCalledTimes(1);
    expect(transactionRepo.reassignCategory).toHaveBeenCalledWith("cat-1", "cat-2", "user-123");
    expect(categoryRepo.delete).toHaveBeenCalledWith("cat-1", "user-123");
    expect(transactionRepo.reassignCategory.mock.invocationCallOrder[0]).toBeLessThan(
      categoryRepo.delete.mock.invocationCallOrder[0]!,
    );
  });

  it("refuses to move the transactions into the category being deleted", async () => {
    categoryRepo.findByIdAndUserId.mockResolvedValue(category("cat-1"));

    await expect(useCase.execute("cat-1", "user-123", "cat-1")).rejects.toThrow(
      DomainRuleViolation,
    );
    expect(categoryRepo.delete).not.toHaveBeenCalled();
  });

  it("answers 404 when the category to move to is not the user's", async () => {
    categoryRepo.findByIdAndUserId
      .mockResolvedValueOnce(category("cat-1"))
      .mockResolvedValueOnce(null);

    await expect(useCase.execute("cat-1", "user-123", "cat-9")).rejects.toThrow(NotFoundException);
    expect(transactionRepo.reassignCategory).not.toHaveBeenCalled();
    expect(categoryRepo.delete).not.toHaveBeenCalled();
  });

  it("refuses a category of the other type", async () => {
    categoryRepo.findByIdAndUserId
      .mockResolvedValueOnce(category("cat-1"))
      .mockResolvedValueOnce(category("cat-2", CategoryType.RECEIVABLE));

    await expect(useCase.execute("cat-1", "user-123", "cat-2")).rejects.toThrow(
      DomainRuleViolation,
    );
    expect(transactionRepo.reassignCategory).not.toHaveBeenCalled();
  });
});
