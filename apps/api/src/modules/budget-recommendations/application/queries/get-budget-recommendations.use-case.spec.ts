import { Test, TestingModule } from "@nestjs/testing";
import { GetBudgetRecommendationsUseCase } from "./get-budget-recommendations.use-case";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("GetBudgetRecommendationsUseCase", () => {
  let useCase: GetBudgetRecommendationsUseCase;
  let mockSummary: { execute: jest.Mock };
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";

  const bg = (id: string, name: string, target: number, actual: number) => ({
    budgetGroupId: id,
    name,
    icon: null,
    color: null,
    monthlyTarget: target,
    actual,
  });

  const summaryWith = (groups: any[]) => ({
    month: "2026-06",
    totalIncome: 0,
    totalExpenses: 0,
    totalInvestments: 0,
    balance: 0,
    plannedVsRealized: {
      plannedExpenses: 0,
      realizedExpenses: 0,
      plannedIncome: 0,
      realizedIncome: 0,
      overdueExpenses: 0,
      overdueIncome: 0,
    },
    expensesByCategory: [],
    receivablesByCategory: [],
    budgetGroupSummary: groups,
  });

  const aiOk = (text: string) => ({
    text,
    usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
  });

  beforeEach(async () => {
    mockSummary = { execute: jest.fn() };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(true),
      complete: jest.fn(),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetBudgetRecommendationsUseCase,
        { provide: GetMonthlySummaryUseCase, useValue: mockSummary },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(GetBudgetRecommendationsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("returns empty (no AI call) when there are no budget groups", async () => {
    mockSummary.execute.mockResolvedValue(summaryWith([]));
    const result = await useCase.execute(userId, "2026-06");
    expect(result.recommendations).toEqual([]);
    expect(mockAi.complete).not.toHaveBeenCalled();
  });

  it("gathers the current month plus two prior months", async () => {
    mockSummary.execute.mockResolvedValue(summaryWith([bg("g1", "Fixed", 1000, 900)]));
    mockAi.complete.mockResolvedValue(aiOk("[]"));
    await useCase.execute(userId, "2026-06");
    const months = mockSummary.execute.mock.calls.map((c) => c[1]);
    expect(months).toEqual(["2026-06", "2026-05", "2026-04"]);
  });

  it("uses the AI recommendation when valid", async () => {
    mockSummary.execute
      .mockResolvedValueOnce(summaryWith([bg("g1", "Fixed", 1000, 900)]))
      .mockResolvedValueOnce(summaryWith([bg("g1", "Fixed", 1000, 850)]))
      .mockResolvedValueOnce(summaryWith([bg("g1", "Fixed", 1000, 950)]));
    mockAi.complete.mockResolvedValue(
      aiOk('[{"budgetGroupId":"g1","recommendedTarget":920,"rationale":"Trim a little slack."}]'),
    );
    const result = await useCase.execute(userId, "2026-06");
    expect(result.recommendations).toEqual([
      {
        budgetGroupId: "g1",
        name: "Fixed",
        currentTarget: 1000,
        recommendedTarget: 920,
        rationale: "Trim a little slack.",
      },
    ]);
    expect(mockAi.complete).toHaveBeenCalledWith(expect.objectContaining({ role: "smart" }));
  });

  it("falls back to the rounded average of recent actuals when AI is disabled", async () => {
    mockAi.isEnabled.mockReturnValue(false);
    mockSummary.execute
      .mockResolvedValueOnce(summaryWith([bg("g1", "Fixed", 1000, 900)]))
      .mockResolvedValueOnce(summaryWith([bg("g1", "Fixed", 1000, 800)]))
      .mockResolvedValueOnce(summaryWith([bg("g1", "Fixed", 1000, 700)]));
    const result = await useCase.execute(userId, "2026-06");
    // avg(900,800,700)=800 → rounded to nearest 10 = 800
    expect(result.recommendations[0]!.recommendedTarget).toBe(800);
    expect(result.recommendations[0]!.rationale).toBe("");
    expect(mockAi.complete).not.toHaveBeenCalled();
  });

  it("ignores hallucinated group ids and falls back to baseline", async () => {
    mockSummary.execute.mockResolvedValue(summaryWith([bg("g1", "Fixed", 1000, 640)]));
    mockAi.complete.mockResolvedValue(
      aiOk('[{"budgetGroupId":"ghost","recommendedTarget":50,"rationale":"x"}]'),
    );
    const result = await useCase.execute(userId, "2026-06");
    expect(result.recommendations[0]!.recommendedTarget).toBe(640); // baseline, AI ignored
    expect(result.recommendations[0]!.rationale).toBe("");
  });

  it("falls back to baseline when AI output is unparseable", async () => {
    mockSummary.execute.mockResolvedValue(summaryWith([bg("g1", "Fixed", 1000, 320)]));
    mockAi.complete.mockResolvedValue(aiOk("not json"));
    const result = await useCase.execute(userId, "2026-06");
    expect(result.recommendations[0]!.recommendedTarget).toBe(320);
  });

  it("writes rationales in the requested language", async () => {
    mockSummary.execute.mockResolvedValue(summaryWith([bg("g1", "Fixed", 1000, 900)]));
    mockAi.complete.mockResolvedValue(aiOk("[]"));
    await useCase.execute(userId, "2026-06", "pt-BR");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({ system: expect.stringContaining("Brazilian Portuguese") }),
    );
  });
});
