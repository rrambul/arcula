import { Test, TestingModule } from "@nestjs/testing";
import { CategoryType, TransactionType } from "@arcula/shared-types";
import { SuggestCategoryUseCase } from "./suggest-category.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../../categories/domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../../categories/domain/entities/category.entity";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("SuggestCategoryUseCase", () => {
  let useCase: SuggestCategoryUseCase;
  let categoryRepo: Pick<jest.Mocked<ICategoryRepository>, "findByUserIdAndType">;
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";
  const input = { title: "Uber to airport", description: null, type: TransactionType.EXPENSE };

  const category = (id: string, name: string) =>
    new CategoryEntity({
      id,
      userId,
      budgetGroupId: null,
      name,
      type: CategoryType.EXPENSE,
      icon: null,
      color: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

  const categories = [category("c1", "Transport"), category("c2", "Food")];

  const aiResult = (text: string) => ({
    text,
    usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
  });

  beforeEach(async () => {
    categoryRepo = { findByUserIdAndType: jest.fn().mockResolvedValue(categories) };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(true),
      complete: jest.fn(),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SuggestCategoryUseCase,
        { provide: CATEGORY_REPOSITORY, useValue: categoryRepo },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(SuggestCategoryUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns empty when AI is disabled (no call made)", async () => {
    mockAi.isEnabled.mockReturnValue(false);
    const result = await useCase.execute(userId, input);
    expect(result).toEqual({ categoryId: null, categoryName: null, confidence: 0 });
    expect(mockAi.complete).not.toHaveBeenCalled();
  });

  it("returns empty when the user has no categories of that type", async () => {
    categoryRepo.findByUserIdAndType.mockResolvedValue([]);
    const result = await useCase.execute(userId, input);
    expect(result.categoryId).toBeNull();
    expect(mockAi.complete).not.toHaveBeenCalled();
  });

  it("queries categories by user and type and uses the fast model", async () => {
    mockAi.complete.mockResolvedValue(aiResult('{"categoryId":"c1","confidence":0.9}'));
    await useCase.execute(userId, input);
    expect(categoryRepo.findByUserIdAndType).toHaveBeenCalledWith(userId, CategoryType.EXPENSE);
    expect(mockAi.complete).toHaveBeenCalledWith(expect.objectContaining({ role: "fast" }));
  });

  it("resolves the suggested id to a real category with name + confidence", async () => {
    mockAi.complete.mockResolvedValue(aiResult('{"categoryId":"c1","confidence":0.82}'));
    const result = await useCase.execute(userId, input);
    expect(result).toEqual({ categoryId: "c1", categoryName: "Transport", confidence: 0.82 });
  });

  it("strips code fences before parsing", async () => {
    mockAi.complete.mockResolvedValue(
      aiResult('```json\n{"categoryId":"c2","confidence":0.5}\n```'),
    );
    const result = await useCase.execute(userId, input);
    expect(result.categoryId).toBe("c2");
    expect(result.categoryName).toBe("Food");
  });

  it("rejects a hallucinated id not in the user set", async () => {
    mockAi.complete.mockResolvedValue(
      aiResult('{"categoryId":"does-not-exist","confidence":0.99}'),
    );
    const result = await useCase.execute(userId, input);
    expect(result.categoryId).toBeNull();
  });

  it("returns empty on a null suggestion", async () => {
    mockAi.complete.mockResolvedValue(aiResult('{"categoryId":null,"confidence":0}'));
    const result = await useCase.execute(userId, input);
    expect(result.categoryId).toBeNull();
  });

  it("returns empty on unparseable output", async () => {
    mockAi.complete.mockResolvedValue(aiResult("I think it is Transport"));
    const result = await useCase.execute(userId, input);
    expect(result.categoryId).toBeNull();
  });

  it("clamps confidence to the 0..1 range", async () => {
    mockAi.complete.mockResolvedValue(aiResult('{"categoryId":"c1","confidence":4.5}'));
    const result = await useCase.execute(userId, input);
    expect(result.confidence).toBe(1);
  });
});
