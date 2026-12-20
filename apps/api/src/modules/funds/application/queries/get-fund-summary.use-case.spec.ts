import { Test, TestingModule } from "@nestjs/testing";
import { GetFundSummaryUseCase } from "./get-fund-summary.use-case";
import {
  FUND_SUMMARY_DAO,
  type FundMonthTotals,
  type IFundSummaryDao,
} from "../daos/fund-summary.dao.interface";

describe("GetFundSummaryUseCase", () => {
  let useCase: GetFundSummaryUseCase;
  let mockDao: jest.Mocked<IFundSummaryDao>;

  const mockUserId = "user-123";
  const month = "2026-06";

  const totals = (overrides: Partial<FundMonthTotals> = {}): FundMonthTotals => ({
    totalActive: 0,
    totalPlanned: 0,
    totalAllPlanned: 0,
    totalSpent: 0,
    activeCount: 0,
    plannedCount: 0,
    allPlannedCount: 0,
    ...overrides,
  });

  beforeEach(async () => {
    mockDao = { getMonthTotals: jest.fn().mockResolvedValue(totals()) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GetFundSummaryUseCase, { provide: FUND_SUMMARY_DAO, useValue: mockDao }],
    }).compile();

    useCase = module.get<GetFundSummaryUseCase>(GetFundSummaryUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns summary with correct structure", async () => {
    mockDao.getMonthTotals.mockResolvedValue(
      totals({
        totalActive: 10000,
        totalPlanned: 2000,
        totalAllPlanned: 5000,
        totalSpent: 3000,
        activeCount: 3,
        plannedCount: 1,
        allPlannedCount: 2,
      }),
    );

    const result = await useCase.execute(mockUserId, month);

    expect(result).toEqual({
      month: "2026-06",
      totalActive: 10000,
      totalPlanned: 2000,
      totalAllPlanned: 5000,
      totalSpent: 3000,
      remaining: 7000,
      activeCount: 3,
      plannedCount: 1,
      allPlannedCount: 2,
    });
  });

  it("handles zero amounts", async () => {
    const result = await useCase.execute(mockUserId, "2026-01");

    expect(result.totalActive).toBe(0);
    expect(result.totalPlanned).toBe(0);
    expect(result.totalAllPlanned).toBe(0);
    expect(result.totalSpent).toBe(0);
    expect(result.remaining).toBe(0);
    expect(result.activeCount).toBe(0);
  });

  it("calculates remaining as totalActive minus totalSpent", async () => {
    mockDao.getMonthTotals.mockResolvedValue(totals({ totalActive: 5000, totalSpent: 2000 }));

    const result = await useCase.execute(mockUserId, month);

    expect(result.remaining).toBe(3000);
  });

  it("rounds monetary values to 2 decimal places", async () => {
    mockDao.getMonthTotals.mockResolvedValue(
      totals({
        totalActive: 1000.555,
        totalPlanned: 200.333,
        totalAllPlanned: 500.777,
        totalSpent: 300.111,
      }),
    );

    const result = await useCase.execute(mockUserId, month);

    expect(result.totalActive).toBe(1000.56);
    expect(result.totalPlanned).toBe(200.33);
    expect(result.totalAllPlanned).toBe(500.78);
    expect(result.totalSpent).toBe(300.11);
  });

  describe("the month window it asks the DAO for", () => {
    it("asks for the requesting user", async () => {
      await useCase.execute("someone-else", month);

      expect(mockDao.getMonthTotals).toHaveBeenCalledWith("someone-else", expect.anything());
    });

    it("runs the month window in UTC, from midnight on the 1st to the last millisecond of the last day", async () => {
      await useCase.execute(mockUserId, "2026-12");

      expect(mockDao.getMonthTotals).toHaveBeenCalledWith(mockUserId, {
        start: new Date("2026-12-01T00:00:00.000Z"),
        end: new Date("2026-12-31T23:59:59.999Z"),
      });
    });

    it("stretches February to the 29th in a leap year", async () => {
      await useCase.execute(mockUserId, "2024-02");

      expect(mockDao.getMonthTotals).toHaveBeenCalledWith(mockUserId, {
        start: new Date("2024-02-01T00:00:00.000Z"),
        end: new Date("2024-02-29T23:59:59.999Z"),
      });
    });

    it("stops February at the 28th outside a leap year", async () => {
      await useCase.execute(mockUserId, "2026-02");

      expect(mockDao.getMonthTotals).toHaveBeenCalledWith(mockUserId, {
        start: new Date("2026-02-01T00:00:00.000Z"),
        end: new Date("2026-02-28T23:59:59.999Z"),
      });
    });
  });
});
