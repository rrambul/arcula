import { Test, TestingModule } from "@nestjs/testing";
import { CreateCategoryUseCase } from "./create-category.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../domain/entities/category.entity";
import type { CreateCategoryInput } from "@arcula/shared-validators";
import { CategoryType } from "@arcula/shared-types";

describe("CreateCategoryUseCase", () => {
  let useCase: CreateCategoryUseCase;
  let mockRepository: jest.Mocked<ICategoryRepository>;

  const mockUserId = "user-1";
  const mockCategoryId = "cat-1";

  beforeEach(async () => {
    mockRepository = {
      findAllByUserId: jest.fn(),
      findByIdAndUserId: jest.fn(),
      findByUserIdAndType: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createMany: jest.fn(),
      renameMany: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCategoryUseCase,
        {
          provide: CATEGORY_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<CreateCategoryUseCase>(CreateCategoryUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("happy path", () => {
    const input: CreateCategoryInput = {
      name: "Food",
      type: CategoryType.EXPENSE,
      icon: "cart",
      color: "#ff0000",
    };

    beforeEach(() => {
      const entity = new CategoryEntity({
        id: mockCategoryId,
        userId: mockUserId,
        budgetGroupId: null,
        name: input.name,
        type: input.type,
        icon: input.icon ?? null,
        color: input.color ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockRepository.create.mockResolvedValue(entity);
    });

    it("calls repository.create with correct payload and returns plain object", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(mockRepository.create).toHaveBeenCalledWith({
        userId: mockUserId,
        name: "Food",
        type: CategoryType.EXPENSE,
        icon: "cart",
        color: "#ff0000",
      });

      expect(result).toMatchObject({
        id: mockCategoryId,
        userId: mockUserId,
        budgetGroupId: null,
        name: "Food",
        type: CategoryType.EXPENSE,
      });
    });
  });

  describe("error cases", () => {
    it("propagates repository errors", async () => {
      const input: CreateCategoryInput = { name: "X", type: CategoryType.RECEIVABLE };
      mockRepository.create.mockRejectedValue(new Error("duplicate"));

      await expect(useCase.execute(mockUserId, input)).rejects.toThrow("duplicate");
      expect(mockRepository.create).toHaveBeenCalled();
    });
  });
});
