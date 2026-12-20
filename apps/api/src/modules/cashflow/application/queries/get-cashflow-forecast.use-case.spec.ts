import { Test, TestingModule } from "@nestjs/testing";
import { GetCashflowForecastUseCase } from "./get-cashflow-forecast.use-case";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";

describe("GetCashflowForecastUseCase", () => {
  let useCase: GetCashflowForecastUseCase;
  let mockSummary: { execute: jest.Mock };
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";

  const summary = (month: string, over: Partial<any> = {}) => ({
    month,
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 0,
    balance: 2000,
    plannedVsRealized: {
      plannedExpenses: 1000,
      realizedExpenses: 2000,
      plannedIncome: 1500,
      realizedIncome: 3500,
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
    mockSummary = {
      execute: jest.fn().mockImplementation((_u: string, m: string) => Promise.resolve(summary(m))),
    };
    mockAi = {
      isEnabled: jest.fn().mockReturnValue(true),
      complete: jest.fn().mockResolvedValue(aiOk("You are on track.")),
      completeWithTools: jest.fn(),
      completeWithImage: jest.fn(),
      info: jest.fn().mockReturnValue({ vision: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetCashflowForecastUseCase,
        { provide: GetMonthlySummaryUseCase, useValue: mockSummary },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(GetCashflowForecastUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("queries only the anchor month (no forward forecast)", async () => {
    await useCase.execute(userId, "2026-06");
    const months = mockSummary.execute.mock.calls.map((c) => c[1]);
    expect(months).toEqual(["2026-06"]);
  });

  it("derives position, expected flows, and projected end balance", async () => {
    const result = await useCase.execute(userId, "2026-06");
    // realized 3500 - 2000 = 1500; inflows 1500+0; outflows 1000+0
    expect(result.currentPosition).toBe(1500);
    expect(result.expectedInflows).toBe(1500);
    expect(result.expectedOutflows).toBe(1000);
    expect(result.projectedEndBalance).toBe(2000); // 1500 + 1500 - 1000
  });

  it("includes overdue items in the expected flows", async () => {
    mockSummary.execute.mockImplementation((_u: string, m: string) =>
      Promise.resolve(
        m === "2026-06"
          ? summary(m, {
              plannedVsRealized: {
                plannedExpenses: 1000,
                realizedExpenses: 2000,
                plannedIncome: 1500,
                realizedIncome: 3500,
                overdueExpenses: 500,
                overdueIncome: 200,
              },
            })
          : summary(m),
      ),
    );
    const result = await useCase.execute(userId, "2026-06");
    expect(result.expectedInflows).toBe(1700); // 1500 + 200
    expect(result.expectedOutflows).toBe(1500); // 1000 + 500
  });

  it("asks the smart model for an explanation in the requested language", async () => {
    await useCase.execute(userId, "2026-06", "pt-BR");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "smart",
        system: expect.stringContaining("Brazilian Portuguese"),
      }),
    );
  });

  it("returns an empty summary (no AI call) when AI is disabled", async () => {
    mockAi.isEnabled.mockReturnValue(false);
    const result = await useCase.execute(userId, "2026-06");
    expect(result.summary).toBe("");
    expect(mockAi.complete).not.toHaveBeenCalled();
    expect(result.projectedEndBalance).toBe(2000);
  });
});
