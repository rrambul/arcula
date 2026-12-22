import { Test, TestingModule } from "@nestjs/testing";
import { SeedDefaultCategoriesUseCase } from "./seed-default-categories.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../domain/entities/category.entity";
import { CategoryType } from "@arcula/shared-types";

describe("SeedDefaultCategoriesUseCase", () => {
  let useCase: SeedDefaultCategoriesUseCase;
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
        SeedDefaultCategoriesUseCase,
        { provide: CATEGORY_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<SeedDefaultCategoriesUseCase>(SeedDefaultCategoriesUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("should seed default categories when user has no categories", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await useCase.execute(mockUserId);

    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(mockUserId);
    expect(mockRepository.createMany).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ userId: mockUserId, name: expect.any(String) }),
      ]),
    );
  });

  it("should not seed categories when user already has categories", async () => {
    const existingCategories = [
      new CategoryEntity({
        id: "cat-1",
        userId: mockUserId,
        budgetGroupId: null,
        name: "Food",
        type: CategoryType.EXPENSE,
        icon: null,
        color: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ];

    mockRepository.findAllByUserId.mockResolvedValue(existingCategories);

    await useCase.execute(mockUserId);

    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(mockUserId);
    expect(mockRepository.createMany).not.toHaveBeenCalled();
  });

  it("should create categories with correct userId", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await useCase.execute(mockUserId);

    const createManyCall = mockRepository.createMany.mock.calls[0]?.[0];
    expect(createManyCall).toBeDefined();
    expect(createManyCall?.every((cat) => cat.userId === mockUserId)).toBe(true);
  });

  it("should create multiple default categories", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await useCase.execute(mockUserId);

    const createManyCall = mockRepository.createMany.mock.calls[0]?.[0];
    expect(createManyCall).toBeDefined();
    expect(createManyCall!.length).toBeGreaterThan(0);
  });

  it("should not return any value", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await expect(useCase.execute(mockUserId)).resolves.toBeUndefined();
  });

  it("seeds Portuguese category names for a pt-BR locale", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await useCase.execute(mockUserId, "pt-BR");

    const names = (mockRepository.createMany.mock.calls[0]?.[0] ?? []).map((c) => c.name);
    expect(names).toContain("Moradia");
    expect(names).toContain("Salário");
  });

  it("seeds English category names by default", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await useCase.execute(mockUserId, "en");

    const names = (mockRepository.createMany.mock.calls[0]?.[0] ?? []).map((c) => c.name);
    expect(names).toContain("Housing");
    expect(names).toContain("Salary");
  });

  it("records which starter each seeded category is", async () => {
    mockRepository.findAllByUserId.mockResolvedValue([]);
    mockRepository.createMany.mockResolvedValue();

    await useCase.execute(mockUserId, "pt-BR");

    const seeded = mockRepository.createMany.mock.calls[0]?.[0] ?? [];
    expect(seeded).toContainEqual(
      expect.objectContaining({ name: "Alimentação", starterKey: "food" }),
    );
    expect(seeded.every((c) => typeof c.starterKey === "string")).toBe(true);
  });
});
