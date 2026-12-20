import { Test, TestingModule } from "@nestjs/testing";
import { CategoryType } from "@arcula/shared-types";
import { ScanReceiptUseCase } from "./scan-receipt.use-case";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../../categories/domain/repositories/category.repository.interface";
import { CategoryEntity } from "../../../categories/domain/entities/category.entity";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("ScanReceiptUseCase", () => {
  let useCase: ScanReceiptUseCase;
  let categoryRepo: Pick<jest.Mocked<ICategoryRepository>, "findByUserIdAndType">;
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";
  const input = { image: "BASE64", mediaType: "image/jpeg" as const };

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

  const categories = [category("c1", "Groceries"), category("c2", "Transport")];

  const aiOk = (text: string) => ({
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
        ScanReceiptUseCase,
        { provide: CATEGORY_REPOSITORY, useValue: categoryRepo },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(ScanReceiptUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns an empty extraction (no vision call) when AI is disabled", async () => {
    mockAi.isEnabled.mockReturnValue(false);
    const result = await useCase.execute(userId, input);
    expect(result).toEqual({
      merchant: null,
      amount: null,
      date: null,
      suggestedCategoryId: null,
      suggestedCategoryName: null,
    });
    expect(mockAi.completeWithImage).not.toHaveBeenCalled();
  });

  it("returns an empty extraction when the configured model cannot read images", async () => {
    mockAi.isEnabled.mockReturnValue(true);
    mockAi.info.mockReturnValue({ vision: false } as never);
    const result = await useCase.execute(userId, input);
    expect(result.amount).toBeNull();
    expect(mockAi.completeWithImage).not.toHaveBeenCalled();
  });

  it("calls the vision model with the image and the user EXPENSE categories", async () => {
    mockAi.completeWithImage.mockResolvedValue(
      aiOk(
        '{"merchant":"Pão de Açúcar","amount":87.4,"date":"2026-06-02","suggestedCategoryId":"c1"}',
      ),
    );
    await useCase.execute(userId, input);
    expect(categoryRepo.findByUserIdAndType).toHaveBeenCalledWith(userId, CategoryType.EXPENSE);
    expect(mockAi.completeWithImage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "vision",
        image: { data: "BASE64", mediaType: "image/jpeg" },
      }),
    );
  });

  it("extracts merchant/amount/date and resolves the suggested category", async () => {
    mockAi.completeWithImage.mockResolvedValue(
      aiOk(
        '{"merchant":"Pão de Açúcar","amount":87.4,"date":"2026-06-02","suggestedCategoryId":"c1"}',
      ),
    );
    const result = await useCase.execute(userId, input);
    expect(result).toEqual({
      merchant: "Pão de Açúcar",
      amount: 87.4,
      date: "2026-06-02",
      suggestedCategoryId: "c1",
      suggestedCategoryName: "Groceries",
    });
  });

  it("strips code fences before parsing", async () => {
    mockAi.completeWithImage.mockResolvedValue(
      aiOk('```json\n{"merchant":"Uber","amount":24,"date":null,"suggestedCategoryId":"c2"}\n```'),
    );
    const result = await useCase.execute(userId, input);
    expect(result.merchant).toBe("Uber");
    expect(result.suggestedCategoryName).toBe("Transport");
  });

  it("drops a hallucinated category id", async () => {
    mockAi.completeWithImage.mockResolvedValue(
      aiOk('{"merchant":"X","amount":10,"date":null,"suggestedCategoryId":"ghost"}'),
    );
    const result = await useCase.execute(userId, input);
    expect(result.suggestedCategoryId).toBeNull();
    expect(result.suggestedCategoryName).toBeNull();
  });

  it("nulls out an invalid date and a non-positive amount", async () => {
    mockAi.completeWithImage.mockResolvedValue(
      aiOk('{"merchant":"X","amount":0,"date":"02/06/2026","suggestedCategoryId":null}'),
    );
    const result = await useCase.execute(userId, input);
    expect(result.amount).toBeNull();
    expect(result.date).toBeNull();
  });

  it("returns empty fields when the model output is unparseable", async () => {
    mockAi.completeWithImage.mockResolvedValue(aiOk("I see a receipt for groceries"));
    const result = await useCase.execute(userId, input);
    expect(result).toEqual({
      merchant: null,
      amount: null,
      date: null,
      suggestedCategoryId: null,
      suggestedCategoryName: null,
    });
  });
});
