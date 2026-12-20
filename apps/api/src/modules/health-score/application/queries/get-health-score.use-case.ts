import { Inject, Injectable } from "@nestjs/common";
import { getMonthRange, parseMonthString } from "@arcula/shared-utils";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { languageName } from "../../../../infrastructure/i18n/locale";
import { HEALTH_SCORE_DAO, type IHealthScoreDao } from "../daos/health-score.dao.interface";

type Rating = "excellent" | "good" | "fair" | "attention";

export interface HealthScoreResult {
  month: string;
  score: number;
  rating: Rating;
  components: { key: string; score: number }[];
  summary: string;
  generatedAt: string;
}

const SYSTEM_PROMPT = `You explain a user's monthly financial health score for a budgeting app (Brazil, BRL).
You receive the overall score (0-100), a rating, and component sub-scores (savings rate, bill health, investment rate, budget adherence).
Write 2-3 short sentences: what the score reflects and one concrete, encouraging tip to improve it.
Plain text only — no markdown, no lists, no preamble. Neutral and supportive; not financial product advice.`;

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

@Injectable()
export class GetHealthScoreUseCase {
  constructor(
    private readonly monthlySummary: GetMonthlySummaryUseCase,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
    @Inject(HEALTH_SCORE_DAO) private readonly dao: IHealthScoreDao,
  ) {}

  async execute(userId: string, month: string, locale?: string): Promise<HealthScoreResult> {
    const { year, month: m } = parseMonthString(month);
    const range = getMonthRange(year, m);
    const [summary, goalDeposits] = await Promise.all([
      this.monthlySummary.execute(userId, month),
      this.dao.sumGoalDeposits(userId, range),
    ]);

    const components = this.computeComponents(summary, goalDeposits);
    const score = components.length
      ? Math.round(components.reduce((sum, c) => sum + c.score, 0) / components.length)
      : 0;
    const rating = this.rate(score);

    const summaryText = await this.explain(score, rating, components, locale);

    return {
      month,
      score,
      rating,
      components,
      summary: summaryText,
      generatedAt: new Date().toISOString(),
    };
  }

  /** Deterministic 0-100 sub-scores. Components that don't apply are omitted. */
  private computeComponents(
    s: Awaited<ReturnType<GetMonthlySummaryUseCase["execute"]>>,
    goalDeposits: number,
  ) {
    const components: { key: string; score: number }[] = [];

    // Savings rate: 20%+ of income saved → 100. A new investment, an aporte and
    // a goal deposit each write their own expense into the month, so the
    // balance already paid for them; add them back (totalInvestments counts the
    // first two, goalDeposits the last), or putting everything you save away
    // would score as saving nothing.
    if (s.totalIncome > 0) {
      const saved = s.balance + s.totalInvestments + goalDeposits;
      components.push({
        key: "savings",
        score: Math.round(clamp01(saved / s.totalIncome / 0.2) * 100),
      });
    }

    // Bill health: penalize overdue expenses as a share of expenses
    if (s.totalExpenses > 0) {
      const overdue = s.plannedVsRealized.overdueExpenses;
      components.push({
        key: "bills",
        score: Math.round(clamp01(1 - overdue / s.totalExpenses) * 100),
      });
    } else {
      components.push({ key: "bills", score: 100 });
    }

    // Investment rate: 10%+ of income invested → 100
    if (s.totalIncome > 0) {
      components.push({
        key: "investing",
        score: Math.round(clamp01(s.totalInvestments / s.totalIncome / 0.1) * 100),
      });
    }

    // Budget adherence: share of budget groups within their target
    if (s.budgetGroupSummary.length > 0) {
      const withinTarget = s.budgetGroupSummary.filter(
        (bg) => bg.actual <= bg.monthlyTarget,
      ).length;
      components.push({
        key: "budget",
        score: Math.round((withinTarget / s.budgetGroupSummary.length) * 100),
      });
    }

    return components;
  }

  private rate(score: number): Rating {
    if (score >= 80) return "excellent";
    if (score >= 60) return "good";
    if (score >= 40) return "fair";
    return "attention";
  }

  private async explain(
    score: number,
    rating: Rating,
    components: { key: string; score: number }[],
    locale?: string,
  ): Promise<string> {
    if (!this.ai.isEnabled()) return "";
    const language = languageName(locale);
    const { text } = await this.ai.complete({
      role: "smart",
      system: `${SYSTEM_PROMPT}\n\nWrite in ${language}.`,
      messages: [{ role: "user", content: JSON.stringify({ score, rating, components }) }],
      maxTokens: 300,
    });
    return text.trim();
  }
}
