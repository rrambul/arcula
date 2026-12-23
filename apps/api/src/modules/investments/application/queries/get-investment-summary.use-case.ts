import { Inject, Injectable } from "@nestjs/common";
import {
  INVESTMENT_REPOSITORY,
  type IInvestmentRepository,
} from "../../domain/repositories/investment.repository.interface";
import type { CdiPercentBase } from "@arcula/shared-types";
import { BcbCdiService, BUILT_IN_RATE_DATE } from "../../infrastructure/services/bcb-cdi.service";
import {
  getMonthRange,
  parseMonthString,
  calculateXirr,
  annualizeReturn,
  percentOfBenchmark,
  realReturn,
  round2,
  round4,
} from "@arcula/shared-utils";
import { aggregatePositions, type CdiProjection } from "../portfolio-aggregation";

/** The 12-month projection of the positions whose benchmark is CDI; the others are left out. */
export interface CdiYieldProjection {
  annualRate: number;
  /** Money in CDI-linked positions today: 0 when no position follows CDI. */
  invested: number;
  projectedTotal12m: number;
  projectedYield12m: number;
  effectiveRate12m: number;
  rateDate: string;
  isLive: boolean;
}

export interface InvestmentSummaryResult {
  month: string;
  totalActive: number;
  totalPlanned: number;
  totalAllPlanned: number;
  projectedTotal: number;
  activeCount: number;
  plannedCount: number;
  allPlannedCount: number;
  activeCdiYield: CdiYieldProjection;
  plannedCdiYield: CdiYieldProjection;
  /** Portfolio money-weighted annualized return (XIRR) over active positions. Null until marked-to-market. */
  xirr: number | null;
  /** Portfolio XIRR as a multiple of the CDI actually paid over the holding period
   * (1.1 = 110% of CDI); falls back to the current CDI rate if history is unavailable. */
  cdiPercent: number | null;
  /** What `cdiPercent` was measured against; null when `cdiPercent` is. */
  cdiPercentBase: CdiPercentBase | null;
  /** Real (inflation-adjusted) annualized return — XIRR net of IPCA over the holding
   * period. Null until marked-to-market or when IPCA history is unavailable. */
  realReturn: number | null;
}

interface CdiRate {
  rate: number;
  date: string;
  isLive: boolean;
}

interface BenchmarkReturns {
  cdiPercent: number | null;
  cdiPercentBase: CdiPercentBase | null;
  realReturn: number | null;
}

@Injectable()
export class GetInvestmentSummaryUseCase {
  constructor(
    @Inject(INVESTMENT_REPOSITORY)
    private readonly repo: IInvestmentRepository,
    private readonly bcbCdiService: BcbCdiService,
  ) {}

  async execute(userId: string, month: string): Promise<InvestmentSummaryResult> {
    const { year, month: m } = parseMonthString(month);
    const { start, end } = getMonthRange(year, m);

    const [cdiData, investments] = await Promise.all([
      this.bcbCdiService.getCurrentRate(),
      this.repo.findAllByUserId(userId),
    ]);
    const positions = investments.map((investment) => investment.toPlain());

    const annualRate = cdiData.rate;
    // Money-weighted return of the whole active portfolio, valued at today.
    const now = new Date();
    const portfolio = aggregatePositions(positions, { start, end, now, annualRate });
    const portfolioXirr = calculateXirr(portfolio.cashflows);
    const benchmarks = await this.benchmarkReturns(
      portfolioXirr,
      portfolio.earliestActiveDate ?? now,
      now,
      cdiData,
    );

    return {
      month,
      totalActive: round2(portfolio.totalActive),
      totalPlanned: round2(portfolio.totalPlanned),
      totalAllPlanned: round2(portfolio.totalAllPlanned),
      projectedTotal: round2(portfolio.projectedTotal),
      activeCount: portfolio.activeCount,
      plannedCount: portfolio.plannedCount,
      allPlannedCount: portfolio.allPlannedCount,
      activeCdiYield: this.cdiProjection(portfolio.activeProjection, cdiData),
      plannedCdiYield: this.cdiProjection(portfolio.plannedProjection, cdiData),
      xirr: portfolioXirr,
      cdiPercent: benchmarks.cdiPercent,
      cdiPercentBase: benchmarks.cdiPercentBase,
      realReturn: benchmarks.realReturn,
    };
  }

  private cdiProjection(projection: CdiProjection, cdiData: CdiRate): CdiYieldProjection {
    const { invested } = projection;
    return {
      annualRate: cdiData.rate,
      invested: round2(invested),
      projectedTotal12m: round2(projection.total),
      projectedYield12m: round2(projection.yield),
      effectiveRate12m: invested > 0 ? round4(projection.yield / invested) : 0,
      rateDate: cdiData.date,
      isLive: cdiData.isLive,
    };
  }

  /**
   * Phase 2.3 — compare the money-weighted return to the CDI actually paid over
   * the holding period (not just today's rate) and to IPCA inflation. Computed
   * only when marked-to-market; degrades gracefully if BCB is unreachable.
   * `cdiPercentBase` says which CDI the share was measured against, so the web
   * labels it truthfully: the history can answer while today's rate is the
   * built-in one, and the other way round.
   */
  private async benchmarkReturns(
    portfolioXirr: number | null,
    start: Date,
    now: Date,
    current: CdiRate,
  ): Promise<BenchmarkReturns> {
    if (portfolioXirr == null) return { cdiPercent: null, cdiPercentBase: null, realReturn: null };

    const [cdiAcc, ipcaAcc] = await Promise.all([
      this.bcbCdiService.getCdiAccumulated(start, now),
      this.bcbCdiService.getIpcaAccumulated(start, now),
    ]);
    const fromHistory = cdiAcc != null && cdiAcc.days > 0;
    // fall back to the current-rate snapshot
    const cdiAnnual = fromHistory ? annualizeReturn(cdiAcc.accumulated, cdiAcc.days) : current.rate;
    const pct = percentOfBenchmark(portfolioXirr, cdiAnnual);
    return {
      cdiPercent: pct == null ? null : round4(pct),
      cdiPercentBase: pct == null ? null : cdiBase(fromHistory, current),
      realReturn:
        ipcaAcc && ipcaAcc.days > 0
          ? round4(realReturn(portfolioXirr, annualizeReturn(ipcaAcc.accumulated, ipcaAcc.days)))
          : null,
    };
  }
}

/** Which CDI a "% of CDI" was measured against (see `CdiPercentBase`). */
function cdiBase(fromHistory: boolean, current: CdiRate): CdiPercentBase {
  if (fromHistory) return "history";
  return current.date === BUILT_IN_RATE_DATE ? "builtIn" : "current";
}
