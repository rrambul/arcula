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
      renameMany: jest.fn(),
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

  describe("in the user's language", () => {
    const category = (id: string, name: string, type: CategoryType, starterKey?: string) =>
      new CategoryEntity({
        id,
        userId: mockUserId,
        budgetGroupId: null,
        name,
        type,
        icon: null,
        color: null,
        starterKey,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

    it("renames the app-named categories into it, then lists them again", async () => {
      const before = [
        category("c1", "Food", CategoryType.EXPENSE, "food"),
        category("c2", "Goals", CategoryType.EXPENSE),
        category("c3", "Pets", CategoryType.EXPENSE),
      ];
      const after = [
        category("c1", "Alimentação", CategoryType.EXPENSE, "food"),
        category("c2", "Cofrinhos", CategoryType.EXPENSE),
        category("c3", "Pets", CategoryType.EXPENSE),
      ];
      mockRepository.findAllByUserId.mockResolvedValueOnce(before).mockResolvedValueOnce(after);

      const result = await useCase.execute(mockUserId, "pt-BR");

      expect(mockRepository.renameMany).toHaveBeenCalledWith(mockUserId, [
        { id: "c1", name: "Alimentação" },
        { id: "c2", name: "Cofrinhos" },
      ]);
      expect(result.map((c) => c.name)).toEqual(["Alimentação", "Cofrinhos", "Pets"]);
    });

    it("writes nothing and reads once when every name already fits", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        category("c1", "Food", CategoryType.EXPENSE, "food"),
      ]);
      await useCase.execute(mockUserId, "en");
      expect(mockRepository.renameMany).not.toHaveBeenCalled();
      expect(mockRepository.findAllByUserId).toHaveBeenCalledTimes(1);
    });

    it("renames nothing when no language is given", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        category("c1", "Food", CategoryType.EXPENSE, "food"),
      ]);
      await useCase.execute(mockUserId);
      expect(mockRepository.renameMany).not.toHaveBeenCalled();
    });
  });
});
