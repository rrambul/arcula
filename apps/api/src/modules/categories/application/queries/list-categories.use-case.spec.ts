import { Test, TestingModule } from "@nestjs/testing";
import { ListCategoriesUseCase } from "./list-categories.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../domain/entities/category.entity";
import { CategoryType } from "@arcula/shared-types";

describe("ListCategoriesUseCase", () => {
  let useCase: ListCategoriesUseCase;
  let mockRepository: jest.Mocked<ICategoryRepository>;

  const mockUserId = "user-123";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      findByUserIdAndType: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListCategoriesUseCase,
        { provide: CATEGORY_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<ListCategoriesUseCase>(ListCategoriesUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should return empty array when no categories exist", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(mockUserId);

    expect(result).toEqual([]);
    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(mockUserId);
  });

  it("should return list of categories", async () => {
    const categories = [
      new CategoryEntity({
        id: "cat-1",
        userId: mockUserId,
        budgetGroupId: null,
        name: "Food",
        type: CategoryType.EXPENSE,
        icon: "utensils",
        color: "#FF6B6B",
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      new CategoryEntity({
        id: "cat-2",
        userId: mockUserId,
        budgetGroupId: null,
        name: "Salary",
        type: CategoryType.RECEIVABLE,
        icon: "dollar",
        color: "#4ECDC4",
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(categories);

    const result = await useCase.execute(mockUserId);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: "cat-1",
      name: "Food",
      type: CategoryType.EXPENSE,
    });
    expect(result[1]).toMatchObject({
      id: "cat-2",
      name: "Salary",
      type: CategoryType.RECEIVABLE,
    });
  });

  it("should return plain objects", async () => {
    const categories = [
      new CategoryEntity({
        id: "cat-1",
        userId: mockUserId,
        budgetGroupId: null,
        name: "Test",
        type: CategoryType.EXPENSE,
        icon: null,
        color: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(categories);

    const result = await useCase.execute(mockUserId);

    expect(result[0]).toMatchObject({
      id: "cat-1",
      userId: mockUserId,
      budgetGroupId: null,
    });
  });
});
