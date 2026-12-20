import { Inject, Injectable } from "@nestjs/common";
import { round2 } from "@arcula/shared-utils";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { languageName } from "../../../../infrastructure/i18n/locale";

export interface CashflowForecastResult {
  month: string;
  currentPosition: number;
  expectedInflows: number;
  expectedOutflows: number;
  projectedEndBalance: number;
  summary: string;
  generatedAt: string;
}

const SYSTEM_PROMPT = `You explain a personal month-end balance projection for a budgeting app (Brazil, BRL).
You receive the current cash position for the month, the inflows/outflows still expected before month end, and the projected end-of-month balance.
Write 2-3 short sentences: what the projection means and one concrete, encouraging tip (e.g. about a likely shortfall or surplus before month end).
Plain text only — no markdown, no lists. Neutral and supportive; not financial product advice. Format money as R$.`;

@Injectable()
export class GetCashflowForecastUseCase {
  constructor(
    private readonly monthlySummary: GetMonthlySummaryUseCase,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, month: string, locale?: string): Promise<CashflowForecastResult> {
    const anchor = await this.monthlySummary.execute(userId, month);

    const pvr = anchor.plannedVsRealized;
    const currentPosition = round2(pvr.realizedIncome - pvr.realizedExpenses);
    const expectedInflows = round2(pvr.plannedIncome + pvr.overdueIncome);
    const expectedOutflows = round2(pvr.plannedExpenses + pvr.overdueExpenses);
    const projectedEndBalance = round2(currentPosition + expectedInflows - expectedOutflows);

    const summary = await this.explain(
      { currentPosition, expectedInflows, expectedOutflows, projectedEndBalance },
      locale,
    );

    return {
      month,
      currentPosition,
      expectedInflows,
      expectedOutflows,
      projectedEndBalance,
      summary,
      generatedAt: new Date().toISOString(),
    };
  }

  private async explain(data: Record<string, unknown>, locale?: string): Promise<string> {
    if (!this.ai.isEnabled()) return "";
    const { text } = await this.ai.complete({
      role: "smart",
      system: `${SYSTEM_PROMPT}\n\nWrite in ${languageName(locale)}.`,
      messages: [{ role: "user", content: JSON.stringify(data) }],
      maxTokens: 300,
    });
    return text.trim();
  }
}
