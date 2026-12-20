import { Test, TestingModule } from "@nestjs/testing";
import { GetSpendingInsightsUseCase } from "./get-spending-insights.use-case";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("GetSpendingInsightsUseCase", () => {
  let useCase: GetSpendingInsightsUseCase;
  let mockSummary: { execute: jest.Mock };
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";

  const summaryFor = (month: string) => ({
    month,
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 500,
    balance: 2000,
    plannedVsRealized: {
      plannedExpenses: 0,
      realizedExpenses: 3000,
      plannedIncome: 0,
      realizedIncome: 5000,
      overdueExpenses: 0,
      overdueIncome: 0,
    },
    expensesByCategory: [
      { categoryId: "c1", categoryName: "Food", color: null, total: 1200 },
      { categoryId: "c2", categoryName: "Transport", color: null, total: 400 },
    ],
    receivablesByCategory: [],
    budgetGroupSummary: [
      {
        budgetGroupId: "bg1",
        name: "Fixed",
        icon: null,
        color: null,
        monthlyTarget: 2000,
        actual: 1800,
      },
    ],
  });

  beforeEach(async () => {
    mockSummary = {
      execute: jest
        .fn()
        .mockImplementation((_u: string, m: string) => Promise.resolve(summaryFor(m))),
    };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(true),
      complete: jest.fn(),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetSpendingInsightsUseCase,
        { provide: GetMonthlySummaryUseCase, useValue: mockSummary },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(GetSpendingInsightsUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("requests the current month plus three prior months", async () => {
    mockAi.complete.mockResolvedValue({
      text: '["a","b"]',
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    await useCase.execute(userId, "2026-06");
    const monthsRequested = mockSummary.execute.mock.calls.map((c) => c[1]);
    expect(monthsRequested).toEqual(["2026-06", "2026-05", "2026-04", "2026-03"]);
  });

  it("calls the smart model with a system prompt", async () => {
    mockAi.complete.mockResolvedValue({
      text: '["x"]',
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    await useCase.execute(userId, "2026-06");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({ role: "smart", system: expect.any(String) }),
    );
  });

  it("parses a JSON array of insights", async () => {
    mockAi.complete.mockResolvedValue({
      text: '["You saved R$2.000", "Food is your top category"]',
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.insights).toEqual(["You saved R$2.000", "Food is your top category"]);
    expect(result.month).toBe("2026-06");
  });

  it("strips code fences before parsing", async () => {
    mockAi.complete.mockResolvedValue({
      text: '```json\n["one","two"]\n```',
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.insights).toEqual(["one", "two"]);
  });

  it("falls back to line-splitting when output is not JSON", async () => {
    mockAi.complete.mockResolvedValue({
      text: "- First insight\n- Second insight",
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.insights).toEqual(["First insight", "Second insight"]);
  });

  it("caps insights at five", async () => {
    mockAi.complete.mockResolvedValue({
      text: JSON.stringify(["1", "2", "3", "4", "5", "6", "7"]),
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.insights).toHaveLength(5);
  });

  it("writes insights in Portuguese when locale is pt-BR", async () => {
    mockAi.complete.mockResolvedValue({
      text: '["um"]',
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });
    await useCase.execute(userId, "2026-06", "pt-BR");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({ system: expect.stringContaining("Brazilian Portuguese") }),
    );
  });

  // Everything the model says is written from this snapshot: a swapped key or a lost sort makes it
  // report confident numbers the user never spent, and the response still parses fine.
  describe("the snapshot handed to the model", () => {
    const aiText = (text: string) => ({
      text,
      usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
    });

    const snapshotSent = () => JSON.parse(mockAi.complete.mock.calls[0]![0].messages[0]!.content);

    const withCurrentMonth = (overrides: Partial<ReturnType<typeof summaryFor>>) => {
      mockSummary.execute.mockImplementation((_u: string, m: string) =>
        Promise.resolve(m === "2026-06" ? { ...summaryFor(m), ...overrides } : summaryFor(m)),
      );
    };

    beforeEach(() => mockAi.complete.mockResolvedValue(aiText('["ok"]')));

    it("sends the six biggest expense categories, biggest first, as name + total", async () => {
      const scrambled = [
        { categoryId: "c1", categoryName: "Pets", color: null, total: 100 },
        { categoryId: "c2", categoryName: "Food", color: null, total: 900 },
        { categoryId: "c3", categoryName: "Gifts", color: null, total: 50 },
        { categoryId: "c4", categoryName: "Transport", color: null, total: 700 },
        { categoryId: "c5", categoryName: "Fun", color: null, total: 300 },
        { categoryId: "c6", categoryName: "Rent", color: null, total: 800 },
        { categoryId: "c7", categoryName: "Misc", color: null, total: 20 },
        { categoryId: "c8", categoryName: "Health", color: null, total: 600 },
      ];
      withCurrentMonth({ expensesByCategory: scrambled });

      await useCase.execute(userId, "2026-06");

      expect(snapshotSent().current.topExpenseCategories).toEqual([
        { name: "Food", total: 900 },
        { name: "Rent", total: 800 },
        { name: "Transport", total: 700 },
        { name: "Health", total: 600 },
        { name: "Fun", total: 300 },
        { name: "Pets", total: 100 },
      ]);
    });

    it("sorts a copy, leaving the summary it was handed in its original order", async () => {
      const scrambled = [
        { categoryId: "c1", categoryName: "Pets", color: null, total: 100 },
        { categoryId: "c2", categoryName: "Food", color: null, total: 900 },
        { categoryId: "c3", categoryName: "Fun", color: null, total: 300 },
      ];
      withCurrentMonth({ expensesByCategory: scrambled });

      await useCase.execute(userId, "2026-06");

      expect(scrambled.map((c) => c.categoryName)).toEqual(["Pets", "Food", "Fun"]);
    });

    it("reports budget groups as spent = actual and target = monthly target, not the reverse", async () => {
      withCurrentMonth({
        budgetGroupSummary: [
          {
            budgetGroupId: "bg1",
            name: "Fixed",
            icon: null,
            color: null,
            monthlyTarget: 2000,
            actual: 1800,
          },
          {
            budgetGroupId: "bg2",
            name: "Fun",
            icon: null,
            color: null,
            monthlyTarget: 300,
            actual: 450,
          },
        ],
      });

      await useCase.execute(userId, "2026-06");

      expect(snapshotSent().current.budgetGroups).toEqual([
        { name: "Fixed", spent: 1800, target: 2000 },
        { name: "Fun", spent: 450, target: 300 },
      ]);
    });

    it("sends the selected month whole and the three prior months as totals only", async () => {
      await useCase.execute(userId, "2026-06");
      const snapshot = snapshotSent();

      expect(snapshot.selectedMonth).toBe("2026-06");
      expect(snapshot.current).toEqual({
        month: "2026-06",
        totalIncome: 5000,
        totalExpenses: 3000,
        balance: 2000,
        totalInvestments: 500,
        topExpenseCategories: [
          { name: "Food", total: 1200 },
          { name: "Transport", total: 400 },
        ],
        budgetGroups: [{ name: "Fixed", spent: 1800, target: 2000 }],
        plannedVsRealized: {
          plannedExpenses: 0,
          realizedExpenses: 3000,
          plannedIncome: 0,
          realizedIncome: 5000,
          overdueExpenses: 0,
          overdueIncome: 0,
        },
      });
      expect(snapshot.previousMonths).toEqual([
        {
          month: "2026-05",
          totalIncome: 5000,
          totalExpenses: 3000,
          balance: 2000,
          totalInvestments: 500,
        },
        {
          month: "2026-04",
          totalIncome: 5000,
          totalExpenses: 3000,
          balance: 2000,
          totalInvestments: 500,
        },
        {
          month: "2026-03",
          totalIncome: 5000,
          totalExpenses: 3000,
          balance: 2000,
          totalInvestments: 500,
        },
      ]);
    });

    it("tells the model which language the snapshot must be answered in", async () => {
      await useCase.execute(userId, "2026-06", "pt-BR");
      expect(snapshotSent().language).toBe("Brazilian Portuguese");
    });
  });
});
