import { Test, TestingModule } from "@nestjs/testing";
import { GetInvestmentSummaryUseCase } from "./get-investment-summary.use-case";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import { BcbCdiService } from "../../infrastructure/services/bcb-cdi.service";

describe("GetInvestmentSummaryUseCase", () => {
  let useCase: GetInvestmentSummaryUseCase;
  let mockRepository: jest.Mocked<Pick<IInvestmentRepository, "findAllByUserId">>;
  let mockBcbCdiService: jest.Mocked<BcbCdiService>;

  const userId = "user-inv-sum-1";
  const month = "2026-04";
  const rate = { rate: 0.14, date: "17/04/2026", isLive: true };

  beforeEach(async () => {
    mockRepository = { findAllByUserId: jest.fn() };
    mockBcbCdiService = {
      getCurrentRate: jest.fn(),
      getCdiAccumulated: jest
        .fn()
        .mockResolvedValue({ accumulated: 0.14, days: 365, isLive: true }),
      getIpcaAccumulated: jest
        .fn()
        .mockResolvedValue({ accumulated: 0.045, days: 365, isLive: true }),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetInvestmentSummaryUseCase,
        { provide: INVESTMENT_REPOSITORY, useValue: mockRepository },
        { provide: BcbCdiService, useValue: mockBcbCdiService },
      ],
    }).compile();

    useCase = module.get<GetInvestmentSummaryUseCase>(GetInvestmentSummaryUseCase);
  });

  afterEach(() => jest.clearAllMocks());

  const position = (over: Record<string, unknown> = {}) =>
    new InvestmentEntity({
      id: "p",
      amount: 0,
      date: new Date("2026-04-15"),
      isPlanned: false,
      movements: [],
      ...over,
    } as any);
  const movement = (over: Record<string, unknown> = {}) => ({
    type: "APORTE",
    amount: 0,
    date: new Date("2026-04-15"),
    isPlanned: false,
    ...over,
  });

  it("computes totals across positions and movements (incl. resgate)", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 5000,
        isPlanned: false,
        date: new Date("2026-04-15"),
        movements: [
          movement({ type: "APORTE", amount: 1000, date: new Date("2026-04-20") }),
          movement({ type: "RESGATE", amount: 500, date: new Date("2026-04-25") }),
        ],
      }),
      position({ id: "p2", amount: 2000, isPlanned: true, date: new Date("2026-04-05") }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalActive).toBe(5500); // 5000 + 1000 − 500
    expect(result.totalPlanned).toBe(2000);
    expect(result.totalAllPlanned).toBe(2000);
    expect(result.projectedTotal).toBe(7500);
    expect(result.activeCount).toBe(1);
    expect(result.plannedCount).toBe(1);
    expect(result.allPlannedCount).toBe(1);
  });

  it("counts planned positions dated outside the month in allPlanned only", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ id: "p1", amount: 1000, isPlanned: true, date: new Date("2026-04-10") }),
      position({ id: "p2", amount: 1000, isPlanned: true, date: new Date("2026-02-01") }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalAllPlanned).toBe(2000);
    expect(result.totalPlanned).toBe(1000);
    expect(result.allPlannedCount).toBe(2);
    expect(result.plannedCount).toBe(1);
    expect(result.projectedTotal).toBe(2000);
  });

  it("includes CDI yield for active CDI-linked investments", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ id: "p1", amount: 10000, isPlanned: false, benchmarkType: "CDI" }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.activeCdiYield.annualRate).toBe(0.14);
    expect(result.activeCdiYield.rateDate).toBe("17/04/2026");
    expect(result.activeCdiYield.isLive).toBe(true);
    expect(result.activeCdiYield.invested).toBe(10000);
    expect(result.activeCdiYield.projectedTotal12m).toBeGreaterThan(10000);
    expect(result.activeCdiYield.projectedYield12m).toBeGreaterThan(0);
  });

  it("projects only the CDI-linked positions and rates the yield on their money", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ id: "p1", amount: 10000, benchmarkType: "CDI", benchmarkValue: 100 }),
      position({ id: "p2", amount: 30000, benchmarkType: "IBOV" }),
      position({ id: "p3", amount: 5000 }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalActive).toBe(45000);
    expect(result.activeCdiYield.invested).toBe(10000);
    expect(result.activeCdiYield.projectedTotal12m).toBeLessThan(12000);
    expect(result.activeCdiYield.effectiveRate12m).toBeCloseTo(
      result.activeCdiYield.projectedYield12m / 10000,
      4,
    );
  });

  it("projects nothing when no position follows CDI", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ id: "p1", amount: 10000, benchmarkType: "IBOV" }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.activeCdiYield).toMatchObject({
      invested: 0,
      projectedTotal12m: 0,
      projectedYield12m: 0,
      effectiveRate12m: 0,
    });
  });

  it("includes CDI yield for planned investments", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue({
      rate: 0.12,
      date: "17/04/2026",
      isLive: true,
    });
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 5000,
        isPlanned: true,
        date: new Date("2026-04-10"),
        benchmarkType: "CDI",
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.plannedCdiYield.annualRate).toBe(0.12);
    expect(result.plannedCdiYield.invested).toBe(5000);
    expect(result.plannedCdiYield.projectedTotal12m).toBeGreaterThan(5000);
    expect(result.plannedCdiYield.projectedYield12m).toBeGreaterThan(0);
  });

  it("handles no positions", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(userId, month);

    expect(result.totalActive).toBe(0);
    expect(result.totalPlanned).toBe(0);
    expect(result.totalAllPlanned).toBe(0);
    expect(result.projectedTotal).toBe(0);
    expect(result.activeCount).toBe(0);
    expect(result.plannedCount).toBe(0);
    expect(result.allPlannedCount).toBe(0);
  });

  it("uses fallback CDI rate when the API is unavailable", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue({
      rate: 0.13,
      date: "fallback",
      isLive: false,
    });
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ amount: 1000, isPlanned: false }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.activeCdiYield.isLive).toBe(false);
    expect(result.activeCdiYield.rateDate).toBe("fallback");
    expect(result.activeCdiYield.annualRate).toBe(0.13);
  });

  it("rounds monetary values to 2 decimals", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ amount: 3333.333, isPlanned: false }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalActive).toBe(3333.33);
  });

  it("queries the user positions with their movements", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([]);

    await useCase.execute(userId, month);

    expect(mockRepository.findAllByUserId).toHaveBeenCalledWith(userId);
  });

  it("projects a CDI-benchmarked position at its declared percentage", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 10000,
        isPlanned: false,
        benchmarkType: "CDI",
        benchmarkValue: 200,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    // 200% of a ~14% CDI compounds to well above the ~1.4k a 100% position would yield.
    expect(result.activeCdiYield.projectedYield12m).toBeGreaterThan(2500);
  });

  it("computes a portfolio XIRR and % of CDI when a position is marked", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 1150,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.xirr).not.toBeNull();
    expect(result.xirr!).toBeGreaterThan(0);
    expect(result.cdiPercent).not.toBeNull();
  });

  it("leaves xirr, cdiPercent and realReturn null when there are no positions", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([]);

    const result = await useCase.execute(userId, month);

    expect(result.xirr).toBeNull();
    expect(result.cdiPercent).toBeNull();
    expect(result.realReturn).toBeNull();
    // No money-weighted return → no benchmark fetch.
    expect(mockBcbCdiService.getCdiAccumulated).not.toHaveBeenCalled();
    expect(mockBcbCdiService.getIpcaAccumulated).not.toHaveBeenCalled();
  });

  it("builds portfolio XIRR from movement cashflows including a resgate", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 1400,
        movements: [
          movement({ type: "APORTE", amount: 500, date: new Date("2025-06-01") }),
          movement({ type: "RESGATE", amount: 200, date: new Date("2025-09-01") }),
        ],
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.xirr).not.toBeNull();
    expect(result.cdiPercent).not.toBeNull();
  });

  it("measures % do CDI against the CDI paid over the actual holding period", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockBcbCdiService.getCdiAccumulated.mockResolvedValue({
      accumulated: 0.1,
      days: 365,
      isLive: true,
    });
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 2000,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    // The series is fetched from the position's start date (the holding-period start).
    expect(mockBcbCdiService.getCdiAccumulated).toHaveBeenCalledTimes(1);
    const startArg = mockBcbCdiService.getCdiAccumulated.mock.calls[0]![0];
    expect(startArg.getTime()).toBe(new Date("2025-01-01").getTime());
    // A doubling clearly beats a ~10% CDI → > 100% do CDI.
    expect(result.cdiPercent!).toBeGreaterThan(1);
  });

  it("reports a real return below the nominal XIRR when IPCA is positive", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockBcbCdiService.getCdiAccumulated.mockResolvedValue({
      accumulated: 0.14,
      days: 365,
      isLive: true,
    });
    mockBcbCdiService.getIpcaAccumulated.mockResolvedValue({
      accumulated: 0.05,
      days: 365,
      isLive: true,
    });
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 1150,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.realReturn).not.toBeNull();
    expect(result.realReturn!).toBeLessThan(result.xirr!);
  });

  it("falls back to the current CDI rate when the historical series is unavailable", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockBcbCdiService.getCdiAccumulated.mockResolvedValue(null);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 1140,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    // Still produces a % do CDI from the current-rate snapshot.
    expect(result.cdiPercent).not.toBeNull();
  });

  describe("what the % of CDI was measured against", () => {
    const marked = () =>
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 1150,
      });

    it("is the history when the CDI paid over the holding period is known", async () => {
      mockBcbCdiService.getCurrentRate.mockResolvedValue({
        rate: 0.1425,
        date: "fallback",
        isLive: false,
      });
      mockRepository.findAllByUserId.mockResolvedValue([marked()]);

      const result = await useCase.execute(userId, month);

      // Today's rate is the built-in one, but the share used the series.
      expect(result.cdiPercentBase).toBe("history");
    });

    it("is the current rate when the history is unavailable", async () => {
      mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
      mockBcbCdiService.getCdiAccumulated.mockResolvedValue(null);
      mockRepository.findAllByUserId.mockResolvedValue([marked()]);

      const result = await useCase.execute(userId, month);

      expect(result.cdiPercentBase).toBe("current");
    });

    it("is the built-in rate when neither the history nor today's rate came from BCB", async () => {
      mockBcbCdiService.getCurrentRate.mockResolvedValue({
        rate: 0.1425,
        date: "fallback",
        isLive: false,
      });
      mockBcbCdiService.getCdiAccumulated.mockResolvedValue(null);
      mockRepository.findAllByUserId.mockResolvedValue([marked()]);

      const result = await useCase.execute(userId, month);

      expect(result.cdiPercent).not.toBeNull();
      expect(result.cdiPercentBase).toBe("builtIn");
    });

    it("is null when there is no % of CDI", async () => {
      mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
      mockRepository.findAllByUserId.mockResolvedValue([]);

      const result = await useCase.execute(userId, month);

      expect(result.cdiPercent).toBeNull();
      expect(result.cdiPercentBase).toBeNull();
    });
  });

  it("leaves realReturn null when IPCA history is unavailable", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockBcbCdiService.getIpcaAccumulated.mockResolvedValue(null);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        isPlanned: false,
        date: new Date("2025-01-01"),
        currentValue: 1150,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.realReturn).toBeNull();
    expect(result.cdiPercent).not.toBeNull();
  });

  it("treats a position loaded without movements as having none", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        date: new Date("2025-01-01"),
        currentValue: 1100,
        movements: undefined,
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.totalActive).toBe(1000);
    expect(result.xirr).not.toBeNull();
  });

  it("leaves cashflows dated after the month out of the projected total", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockRepository.findAllByUserId.mockResolvedValue([
      position({
        id: "p1",
        amount: 1000,
        movements: [movement({ type: "APORTE", amount: 500, date: new Date("2026-05-10") })],
      }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.projectedTotal).toBe(1000);
  });

  it("leaves % do CDI null when the CDI paid over the period was not positive", async () => {
    mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    mockBcbCdiService.getCdiAccumulated.mockResolvedValue({
      accumulated: 0,
      days: 365,
      isLive: true,
    });
    mockRepository.findAllByUserId.mockResolvedValue([
      position({ id: "p1", amount: 1000, date: new Date("2025-01-01"), currentValue: 1150 }),
    ]);

    const result = await useCase.execute(userId, month);

    expect(result.xirr).not.toBeNull();
    expect(result.cdiPercent).toBeNull();
    expect(result.cdiPercentBase).toBeNull();
  });

  // The cashflow list behind "sua rentabilidade": every leg's sign, its date and
  // where the terminal value lands change the headline rate (and the % do CDI and
  // real return derived from it), so the fixtures below pin exact numbers with
  // "today" frozen — 2025-04-01 → 2026-04-01 is exactly 365 days.
  describe("portfolio cashflow construction", () => {
    const today = new Date("2026-04-01T00:00:00.000Z");

    beforeEach(() => {
      jest.useFakeTimers({ now: today });
      mockBcbCdiService.getCurrentRate.mockResolvedValue(rate);
    });

    afterEach(() => jest.useRealTimers());

    it("turns 1000 marked at 1150 a year later into a 15% money-weighted rate", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 1150,
        }),
      ]);

      const result = await useCase.execute(userId, month);

      // −1000 on 2025-04-01, +1150 today → exactly one year at 15%.
      expect(result.xirr).toBeCloseTo(0.15, 4);
      // 15% against a CDI that paid 14% over the same 365 days.
      expect(result.cdiPercent).toBeCloseTo(1.0714, 4);
      // 1.15 / 1.045 − 1 with IPCA at 4.5%.
      expect(result.realReturn).toBeCloseTo(0.1005, 4);
    });

    it("re-annualizes the same 1000 → 1150 position downward when valued two years out", async () => {
      jest.setSystemTime(new Date("2027-04-01T00:00:00.000Z"));
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 1150,
        }),
      ]);

      const result = await useCase.execute(userId, month);

      // The terminal inflow sits at today, not at the position date: 1.15^(1/2) − 1.
      expect(result.xirr).toBeCloseTo(0.0724, 4);
    });

    it("signs aportes as outflows and resgates and proventos as inflows", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 1500,
          movements: [
            movement({ type: "APORTE", amount: 500, date: new Date("2025-10-01") }),
            movement({ type: "RESGATE", amount: 200, date: new Date("2026-01-01") }),
            movement({ type: "PROVENTO", amount: 100, date: new Date("2025-07-01") }),
          ],
        }),
      ]);

      const result = await useCase.execute(userId, month);

      // −1000 @04-01, −500 @10-01, +200 @01-01, +100 @07-01, +1500 today.
      // Flipping the resgate gives −0.0813, dropping the provento 0.1676, and
      // paying the provento out 0.0787 — none of them this rate.
      expect(result.xirr).toBeCloseTo(0.2687, 4);
      expect(result.cdiPercent).toBeCloseTo(1.9193, 4);
      expect(result.realReturn).toBeCloseTo(0.2141, 4);
    });

    it("values an unmarked position at its cost basis, with proventos left out of it", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          movements: [
            movement({ type: "APORTE", amount: 500, date: new Date("2025-10-01") }),
            movement({ type: "RESGATE", amount: 200, date: new Date("2026-01-01") }),
            movement({ type: "PROVENTO", amount: 50, date: new Date("2025-07-01") }),
          ],
        }),
      ]);

      const result = await useCase.execute(userId, month);

      // Terminal inflow is 1000 + 500 − 200 = 1300 (the provento is an inflow of
      // its own, never part of the basis — 1350 would give 0.0863), so the only
      // gain left in the series is the 50 paid out in July.
      expect(result.xirr).toBeCloseTo(0.0431, 4);
    });

    it("keeps planned positions out of the portfolio cashflows", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 1150,
        }),
        position({
          id: "p2",
          amount: 5000,
          isPlanned: true,
          date: new Date("2025-04-01"),
          currentValue: 5000,
        }),
      ]);

      const result = await useCase.execute(userId, month);

      // The planned 5000 sitting flat would drag the portfolio to 0.025.
      expect(result.xirr).toBeCloseTo(0.15, 4);
    });

    it("keeps the earliest active date when a later position comes after it", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 2000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 2200,
        }),
        position({
          id: "p2",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-10-01"),
          currentValue: 1100,
        }),
      ]);

      await useCase.execute(userId, month);

      const [cdiStart] = mockBcbCdiService.getCdiAccumulated.mock.calls[0]!;
      expect(cdiStart.getTime()).toBe(new Date("2025-04-01").getTime());
    });

    it("adds no cashflow for a marcação, which only re-values the position", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 1150,
          movements: [movement({ type: "MARCACAO", amount: 1150, date: new Date("2025-10-01") })],
        }),
      ]);

      const result = await useCase.execute(userId, month);

      // Same 1000 → 1150 over 365 days as the plain case: the marcação is not money in or out.
      expect(result.xirr).toBeCloseTo(0.15, 4);
    });

    it("measures the benchmark window from the earliest active position to today", async () => {
      mockRepository.findAllByUserId.mockResolvedValue([
        position({
          id: "p1",
          amount: 1000,
          isPlanned: false,
          date: new Date("2025-10-01"),
          currentValue: 1100,
        }),
        position({
          id: "p2",
          amount: 2000,
          isPlanned: false,
          date: new Date("2025-04-01"),
          currentValue: 2200,
        }),
        position({
          id: "p3",
          amount: 9000,
          isPlanned: true,
          date: new Date("2024-01-01"),
          currentValue: 9000,
        }),
      ]);

      await useCase.execute(userId, month);

      // Earliest ACTIVE position wins — the older planned one never opens the window.
      const [cdiStart, cdiEnd] = mockBcbCdiService.getCdiAccumulated.mock.calls[0]!;
      expect(cdiStart.getTime()).toBe(new Date("2025-04-01").getTime());
      expect(cdiEnd.getTime()).toBe(today.getTime());
      const [ipcaStart, ipcaEnd] = mockBcbCdiService.getIpcaAccumulated.mock.calls[0]!;
      expect(ipcaStart.getTime()).toBe(new Date("2025-04-01").getTime());
      expect(ipcaEnd.getTime()).toBe(today.getTime());
    });
  });
});
