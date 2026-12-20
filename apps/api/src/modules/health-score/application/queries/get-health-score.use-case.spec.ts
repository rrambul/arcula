import { Test, TestingModule } from "@nestjs/testing";
import { GetHealthScoreUseCase } from "./get-health-score.use-case";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { HEALTH_SCORE_DAO, type IHealthScoreDao } from "../daos/health-score.dao.interface";

describe("GetHealthScoreUseCase", () => {
  let useCase: GetHealthScoreUseCase;
  let mockSummary: { execute: jest.Mock };
  let mockAi: jest.Mocked<IAiProvider>;
  let dao: jest.Mocked<IHealthScoreDao>;
  const userId = "user-1";

  const summary = (over: Partial<any> = {}) => ({
    month: "2026-06",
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
    expensesByCategory: [],
    receivablesByCategory: [],
    budgetGroupSummary: [],
    ...over,
  });

  const aiOk = (text: string) => ({
    text,
    usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
  });

  beforeEach(async () => {
    mockSummary = { execute: jest.fn() };
    dao = { sumGoalDeposits: jest.fn().mockResolvedValue(0) };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(true),
      complete: jest.fn().mockResolvedValue(aiOk("Looking healthy.")),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetHealthScoreUseCase,
        { provide: GetMonthlySummaryUseCase, useValue: mockSummary },
        { provide: AI_PROVIDER, useValue: mockAi },
        { provide: HEALTH_SCORE_DAO, useValue: dao },
      ],
    }).compile();

    useCase = module.get(GetHealthScoreUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("does not score investing as un-saving: the invested amount is added back to the balance", async () => {
    // Income 10000, invested 2000 (its linked expense already lowered the balance to 0).
    mockSummary.execute.mockResolvedValue(
      summary({ totalIncome: 10000, totalExpenses: 10000, totalInvestments: 2000, balance: 0 }),
    );
    const result = await useCase.execute(userId, "2026-06");
    const byKey = Object.fromEntries(result.components.map((c) => [c.key, c.score]));
    expect(byKey.savings).toBe(100);
    expect(byKey.investing).toBe(100);
  });

  it("does not score a goal deposit as un-saving either: it is added back to the balance", async () => {
    // Income 10000, all of it put into a goal (its linked expense lowered the balance to 0).
    mockSummary.execute.mockResolvedValue(
      summary({ totalIncome: 10000, totalExpenses: 10000, totalInvestments: 0, balance: 0 }),
    );
    dao.sumGoalDeposits.mockResolvedValue(2000);
    const result = await useCase.execute(userId, "2026-06");
    const byKey = Object.fromEntries(result.components.map((c) => [c.key, c.score]));
    expect(byKey.savings).toBe(100);
    expect(dao.sumGoalDeposits).toHaveBeenCalledWith(userId, {
      start: new Date("2026-06-01T00:00:00.000Z"),
      end: new Date("2026-06-30T23:59:59.999Z"),
    });
  });

  it("computes savings, bills, and investing components from income", async () => {
    // 40% savings (>=20% → 100); no overdue → bills 100; 10% invested → investing 100
    mockSummary.execute.mockResolvedValue(summary());
    const result = await useCase.execute(userId, "2026-06");
    const byKey = Object.fromEntries(result.components.map((c) => [c.key, c.score]));
    expect(byKey.savings).toBe(100);
    expect(byKey.bills).toBe(100);
    expect(byKey.investing).toBe(100);
    expect(result.components.find((c) => c.key === "budget")).toBeUndefined();
    expect(result.score).toBe(100);
    expect(result.rating).toBe("excellent");
  });

  it("penalizes overdue expenses in bill health", async () => {
    mockSummary.execute.mockResolvedValue(
      summary({
        plannedVsRealized: {
          plannedExpenses: 0,
          realizedExpenses: 1500,
          plannedIncome: 0,
          realizedIncome: 5000,
          overdueExpenses: 1500,
          overdueIncome: 0,
        },
      }),
    );
    const result = await useCase.execute(userId, "2026-06");
    const bills = result.components.find((c) => c.key === "bills")!;
    expect(bills.score).toBe(50); // 1500 overdue / 3000 expenses → 50
  });

  it("includes a budget-adherence component when budget groups exist", async () => {
    mockSummary.execute.mockResolvedValue(
      summary({
        budgetGroupSummary: [
          {
            budgetGroupId: "a",
            name: "Fixed",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 800,
          },
          {
            budgetGroupId: "b",
            name: "Fun",
            icon: null,
            color: null,
            monthlyTarget: 500,
            actual: 900,
          },
        ],
      }),
    );
    const result = await useCase.execute(userId, "2026-06");
    const budget = result.components.find((c) => c.key === "budget")!;
    expect(budget.score).toBe(50); // 1 of 2 within target
  });

  it("rates a weak month as needing attention", async () => {
    mockSummary.execute.mockResolvedValue(
      summary({
        totalIncome: 3000,
        totalExpenses: 3000,
        totalInvestments: 0,
        balance: 0,
        plannedVsRealized: {
          plannedExpenses: 0,
          realizedExpenses: 1000,
          plannedIncome: 0,
          realizedIncome: 3000,
          overdueExpenses: 2000,
          overdueIncome: 0,
        },
      }),
    );
    const result = await useCase.execute(userId, "2026-06");
    // savings 0, investing 0, bills ~33 → avg ~11
    expect(result.score).toBeLessThan(40);
    expect(result.rating).toBe("attention");
  });

  it("asks the smart model for an explanation in the requested language", async () => {
    mockSummary.execute.mockResolvedValue(summary());
    await useCase.execute(userId, "2026-06", "pt-BR");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "smart",
        system: expect.stringContaining("Brazilian Portuguese"),
      }),
    );
  });

  it("returns the score with an empty summary when AI is disabled", async () => {
    mockSummary.execute.mockResolvedValue(summary());
    mockAi.isEnabled.mockReturnValue(false);
    const result = await useCase.execute(userId, "2026-06");
    expect(result.summary).toBe("");
    expect(mockAi.complete).not.toHaveBeenCalled();
    expect(result.score).toBe(100);
  });
});
