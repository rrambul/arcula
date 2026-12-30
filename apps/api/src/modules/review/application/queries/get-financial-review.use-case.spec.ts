import { Test, TestingModule } from "@nestjs/testing";
import { GetFinancialReviewUseCase } from "./get-financial-review.use-case";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import {
  FINANCIAL_REVIEW_DAO,
  type IFinancialReviewDao,
} from "../daos/financial-review.dao.interface";
import { REVIEW_LIMITS, REVIEW_SCHEMA } from "../review-schema";

describe("GetFinancialReviewUseCase", () => {
  let useCase: GetFinancialReviewUseCase;
  let mockSummary: { execute: jest.Mock };
  let dao: jest.Mocked<IFinancialReviewDao>;
  let mockAi: jest.Mocked<IAiProvider>;
  const userId = "user-1";

  const usage = { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 };

  const validReview = JSON.stringify({
    analysis: ["Expenses grew steadily"],
    predictions: ["Food on track to reach R$1.500"],
    optimizations: [
      { title: "Trim delivery", detail: "Back to the April level", estimatedMonthlySaving: 250 },
    ],
    watchouts: [{ title: "Parcela creep", detail: "Installments now 30% of expenses" }],
  });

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
      overdueExpenses: 100,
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
        sourceType: "CATEGORIES",
      },
    ],
  });

  beforeEach(async () => {
    mockSummary = {
      execute: jest
        .fn()
        .mockImplementation((_u: string, m: string) => Promise.resolve(summaryFor(m))),
    };
    dao = {
      listCommittedExpenses: jest.fn().mockResolvedValue([
        { amount: 300, installmentPurchaseId: "ip-1" },
        { amount: 200, installmentPurchaseId: null },
      ]),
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
        GetFinancialReviewUseCase,
        { provide: GetMonthlySummaryUseCase, useValue: mockSummary },
        { provide: FINANCIAL_REVIEW_DAO, useValue: dao },
        { provide: AI_PROVIDER, useValue: mockAi },
      ],
    }).compile();

    useCase = module.get(GetFinancialReviewUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  it("requests the selected month plus five prior months, oldest first", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    const result = await useCase.execute(userId, "2026-06");
    const monthsRequested = mockSummary.execute.mock.calls.map((c) => c[1]);
    expect(monthsRequested).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
    ]);
    expect(result.monthsAnalyzed).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
    ]);
    // the committed expense is read once per month, bounded to that month
    expect(dao.listCommittedExpenses).toHaveBeenCalledTimes(6);
    expect(dao.listCommittedExpenses).toHaveBeenNthCalledWith(1, userId, {
      start: new Date("2026-01-01T00:00:00.000Z"),
      end: new Date("2026-01-31T23:59:59.999Z"),
    });
  });

  it("spans a year boundary correctly", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    const result = await useCase.execute(userId, "2026-02");
    expect(result.monthsAnalyzed).toEqual([
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });

  it("calls the smart model with a system prompt", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    await useCase.execute(userId, "2026-06");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({ role: "smart", system: expect.any(String) }),
    );
  });

  it("feeds per-month category detail, commitments and category trends to the model", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    await useCase.execute(userId, "2026-06");
    const request = mockAi.complete.mock.calls[0]![0] as any;
    // The snapshot comes first; a line with the language follows it.
    const [snapshot] = (request.messages[0].content as string).split("\n\n");
    const payload = JSON.parse(snapshot!);
    expect(payload.months).toHaveLength(6);
    expect(payload.months[0].expensesByCategory).toEqual([
      { name: "Food", total: 1200 },
      { name: "Transport", total: 400 },
    ]);
    expect(payload.months[0].installmentExpenses).toBe(300);
    expect(payload.months[0].recurringExpenses).toBe(200);
    expect(payload.months[0].savingsRatePct).toBe(40);
    const food = payload.categoryTrends.find((c: { name: string }) => c.name === "Food");
    expect(food.monthlyTotals).toEqual([1200, 1200, 1200, 1200, 1200, 1200]);
    expect(food.monthlyAverage).toBe(1200);
    expect(food.trendPct).toBe(0);
  });

  it("asks for the review schema, with the language again at the end of the message", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    await useCase.execute(userId, "2026-06", "pt-BR");
    const request = mockAi.complete.mock.calls[0]![0];
    expect(request.jsonSchema).toBe(REVIEW_SCHEMA);
    expect(request.messages[0]!.content).toMatch(
      /\n\nWrite every text in the JSON in Brazilian Portuguese\.$/,
    );
  });

  it("parses the structured review sections", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.analysis).toEqual(["Expenses grew steadily"]);
    expect(result.predictions).toEqual(["Food on track to reach R$1.500"]);
    expect(result.optimizations).toEqual([
      { title: "Trim delivery", detail: "Back to the April level", estimatedMonthlySaving: 250 },
    ]);
    expect(result.watchouts).toEqual([
      { title: "Parcela creep", detail: "Installments now 30% of expenses" },
    ]);
    expect(result.month).toBe("2026-06");
  });

  it("strips code fences before parsing", async () => {
    mockAi.complete.mockResolvedValue({ text: "```json\n" + validReview + "\n```", usage });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.analysis).toEqual(["Expenses grew steadily"]);
  });

  it("null-safes a missing estimatedMonthlySaving", async () => {
    mockAi.complete.mockResolvedValue({
      text: JSON.stringify({
        analysis: [],
        predictions: [],
        optimizations: [{ title: "A", detail: "B" }],
        watchouts: [],
      }),
      usage,
    });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.optimizations).toEqual([
      { title: "A", detail: "B", estimatedMonthlySaving: null },
    ]);
  });

  it("caps each section length", async () => {
    mockAi.complete.mockResolvedValue({
      text: JSON.stringify({
        analysis: ["1", "2", "3", "4", "5", "6", "7"],
        predictions: ["1", "2", "3", "4", "5"],
        optimizations: Array.from({ length: 8 }, (_, i) => ({
          title: `t${i}`,
          detail: "d",
          estimatedMonthlySaving: null,
        })),
        watchouts: Array.from({ length: 6 }, (_, i) => ({ title: `w${i}`, detail: "d" })),
      }),
      usage,
    });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.analysis).toHaveLength(REVIEW_LIMITS.analysis);
    expect(result.predictions).toHaveLength(REVIEW_LIMITS.predictions);
    expect(result.optimizations).toHaveLength(REVIEW_LIMITS.optimizations);
    expect(result.watchouts).toHaveLength(REVIEW_LIMITS.watchouts);
  });

  it("falls back to analysis lines when output is not JSON", async () => {
    mockAi.complete.mockResolvedValue({ text: "- First point\n- Second point", usage });
    const result = await useCase.execute(userId, "2026-06");
    expect(result.analysis).toEqual(["First point", "Second point"]);
    expect(result.predictions).toEqual([]);
    expect(result.optimizations).toEqual([]);
    expect(result.watchouts).toEqual([]);
  });

  it("writes the review in Portuguese when locale is pt-BR", async () => {
    mockAi.complete.mockResolvedValue({ text: validReview, usage });
    await useCase.execute(userId, "2026-06", "pt-BR");
    expect(mockAi.complete).toHaveBeenCalledWith(
      expect.objectContaining({ system: expect.stringContaining("Brazilian Portuguese") }),
    );
  });

  /**
   * The model is free to return JSON of the wrong shape. These coercers are the
   * only thing between that and the review page, and none of their reject paths
   * were exercised.
   */
  describe("malformed model output", () => {
    const reviewOf = (obj: unknown) => JSON.stringify(obj);
    const run = async (obj: unknown) => {
      mockAi.complete.mockResolvedValue({ text: reviewOf(obj), usage });
      return useCase.execute(userId, "2026-06");
    };

    it("drops a section the model sent as something other than an array", async () => {
      const result = await run({
        analysis: "expenses grew steadily",
        predictions: { next: "more spending" },
        optimizations: "trim delivery",
        watchouts: 42,
      });

      expect(result.analysis).toEqual([]);
      expect(result.predictions).toEqual([]);
      expect(result.optimizations).toEqual([]);
      expect(result.watchouts).toEqual([]);
    });

    it("skips non-object entries inside optimizations and watchouts", async () => {
      const result = await run({
        analysis: [],
        predictions: [],
        optimizations: [null, "trim delivery", 7, { title: "Real one", detail: "keeps" }],
        watchouts: [null, ["nested"], { title: "Watch this", detail: "keeps" }],
      });

      expect(result.optimizations).toEqual([
        { title: "Real one", detail: "keeps", estimatedMonthlySaving: null },
      ]);
      expect(result.watchouts).toEqual([{ title: "Watch this", detail: "keeps" }]);
    });

    it("drops an entry with neither a title nor a detail, but keeps a half-filled one", async () => {
      const result = await run({
        analysis: [],
        predictions: [],
        optimizations: [{}, { title: "   ", detail: "" }, { title: "Title only" }],
        watchouts: [{ detail: "Detail only" }, { title: "", detail: "  " }],
      });

      expect(result.optimizations).toEqual([
        { title: "Title only", detail: "", estimatedMonthlySaving: null },
      ]);
      expect(result.watchouts).toEqual([{ title: "", detail: "Detail only" }]);
    });

    it("discards blank and whitespace-only strings from a text section", async () => {
      const result = await run({
        analysis: ["Real line", "", "   ", "Second line"],
        predictions: [],
        optimizations: [],
        watchouts: [],
      });

      expect(result.analysis).toEqual(["Real line", "Second line"]);
    });

    it("null-safes a non-numeric estimatedMonthlySaving instead of trusting it", async () => {
      const result = await run({
        analysis: [],
        predictions: [],
        optimizations: [
          { title: "A", detail: "a", estimatedMonthlySaving: "250" },
          { title: "B", detail: "b", estimatedMonthlySaving: null },
        ],
        watchouts: [],
      });

      expect(result.optimizations.map((o) => o.estimatedMonthlySaving)).toEqual([null, null]);
    });

    it("treats a top-level JSON array as unusable and salvages nothing structured", async () => {
      const result = await run(["just", "a", "list"]);

      expect(result.optimizations).toEqual([]);
      expect(result.watchouts).toEqual([]);
      expect(result.predictions).toEqual([]);
    });
  });
});
