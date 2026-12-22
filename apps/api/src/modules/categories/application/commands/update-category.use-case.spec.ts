import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { UpdateCategoryUseCase } from "./update-category.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../domain/entities/category.entity";
import type { UpdateCategoryInput } from "@arcula/shared-validators";
import { CategoryType } from "@arcula/shared-types";

describe("UpdateCategoryUseCase", () => {
  let useCase: UpdateCategoryUseCase;
  let mockRepository: jest.Mocked<ICategoryRepository>;

  const mockUserId = "user-123";
  const mockCategoryId = "category-456";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      findByUserIdAndType: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      renameMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateCategoryUseCase,
        { provide: CATEGORY_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<UpdateCategoryUseCase>(UpdateCategoryUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should update category successfully", async () => {
    const existing = new CategoryEntity({
      id: mockCategoryId,
      userId: mockUserId,
      budgetGroupId: null,
      name: "Old Name",
      type: CategoryType.EXPENSE,
      icon: "shopping-cart",
      color: "#ff0000",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = new CategoryEntity({
      ...existing.toPlain(),
      name: "New Name",
      icon: "dollar",
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(updated);

    const input: UpdateCategoryInput = {
      name: "New Name",
      type: CategoryType.EXPENSE,
      icon: "dollar",
      color: "#ff0000",
    };

    const result = await useCase.execute(mockCategoryId, mockUserId, input);

    expect(mockRepository.findByIdAndUserId).toHaveBeenCalledWith(mockCategoryId, mockUserId);
    expect(mockRepository.update).toHaveBeenCalledWith(
      mockCategoryId,
      mockUserId,
      expect.objectContaining({
        name: "New Name",
        icon: "dollar",
      }),
    );
    expect(result.name).toBe("New Name");
  });

  it("should throw NotFoundException when category does not exist", async () => {
    mockRepository.findByIdAndUserId.mockResolvedValue(null);

    const input: UpdateCategoryInput = {
      name: "Test",
      type: CategoryType.RECEIVABLE,
    };

    await expect(useCase.execute(mockCategoryId, mockUserId, input)).rejects.toThrow(
      NotFoundException,
    );
    await expect(useCase.execute(mockCategoryId, mockUserId, input)).rejects.toThrow(
      "Category not found",
    );
  });

  it("should return plain object", async () => {
    const existing = new CategoryEntity({
      id: mockCategoryId,
      userId: mockUserId,
      budgetGroupId: null,
      name: "Test",
      type: CategoryType.EXPENSE,
      icon: null,
      color: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    const input: UpdateCategoryInput = {
      name: "Test",
      type: CategoryType.EXPENSE,
    };

    const result = await useCase.execute(mockCategoryId, mockUserId, input);

    expect(result).toMatchObject({
      id: mockCategoryId,
      userId: mockUserId,
      budgetGroupId: null,
    });
  });

  const entity = (props: Partial<ConstructorParameters<typeof CategoryEntity>[0]>) =>
    new CategoryEntity({
      id: mockCategoryId,
      userId: mockUserId,
      budgetGroupId: null,
      name: "Moradia",
      type: CategoryType.EXPENSE,
      icon: null,
      color: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...props,
    });

  it("keeps the name and type of a system category, but changes its icon and color", async () => {
    const existing = entity({ name: "Investimentos" });
    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    await useCase.execute(mockCategoryId, mockUserId, {
      name: "Aportes",
      type: CategoryType.RECEIVABLE,
      icon: "💰",
      color: "#000000",
    });

    expect(mockRepository.update).toHaveBeenCalledWith(mockCategoryId, mockUserId, {
      name: undefined,
      type: undefined,
      icon: "💰",
      color: "#000000",
    });
  });

  it("takes an expense category out of its budget when it becomes income", async () => {
    const existing = entity({ budgetGroupId: "bg-1" });
    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    await useCase.execute(mockCategoryId, mockUserId, { type: CategoryType.RECEIVABLE });

    expect(mockRepository.update).toHaveBeenCalledWith(
      mockCategoryId,
      mockUserId,
      expect.objectContaining({ type: CategoryType.RECEIVABLE, budgetGroupId: null }),
    );
  });

  it("leaves the budget alone when the type does not change", async () => {
    const existing = entity({ budgetGroupId: "bg-1" });
    mockRepository.findByIdAndUserId.mockResolvedValue(existing);
    mockRepository.update.mockResolvedValue(existing);

    await useCase.execute(mockCategoryId, mockUserId, { type: CategoryType.EXPENSE, name: "Casa" });

    expect(mockRepository.update.mock.calls[0]![2]).not.toHaveProperty("budgetGroupId");
  });
});
