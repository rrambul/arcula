import { Inject, Injectable } from "@nestjs/common";
import {
  parseMonthString,
  getMonthRange,
  toMonthString,
  addMonths,
  round2,
} from "@arcula/shared-utils";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import {
  modelText,
  parseModelJson,
  stripCodeFences,
} from "../../../../infrastructure/ai/model-json";
import { languageName } from "../../../../infrastructure/i18n/locale";
import {
  FINANCIAL_REVIEW_DAO,
  type IFinancialReviewDao,
} from "../daos/financial-review.dao.interface";
import { REVIEW_LIMITS, REVIEW_SCHEMA } from "../review-schema";

const MONTHS_ANALYZED = 6;

const SYSTEM_PROMPT = `You are a sharp, honest personal-finance analyst for a monthly budgeting app (Brazilian market, currency BRL).
You receive a JSON snapshot of one user's finances across the selected month and the preceding months: per-month totals, category series with computed trends, savings rates, and how much of spending is locked into installments (parcelas) and recurring bills.

Produce a financial review with four sections:
- "analysis": 3-4 observations about what actually happened across these months (trends, swings, category creep, savings behavior).
- "predictions": 2-3 grounded projections of where things are heading if current patterns continue (e.g. category on track to reach R$X/month, installment load easing or growing).
- "optimizations": 2-4 concrete opportunities to free up money, each with a title, a short detail, and estimatedMonthlySaving in BRL when the data supports a number (otherwise null). Base estimates strictly on the user's own historical numbers (e.g. returning to an earlier month's level).
- "watchouts": 2-3 patterns worth breaking or risks to avoid (subscription/recurring creep, growing parcela commitment, categories that grow every month, bills that habitually go overdue).

Rules:
- Be concrete: cite real numbers and category names from the data only — never invent figures. Prefer the provided computed trends over doing your own arithmetic.
- Advice must be about the user's own spending habits. Never recommend specific financial products, investments, credit, or institutions.
- Encouraging and neutral in tone — never alarmist or judgmental.
- Format currency as R$ with thousands separators.
- Keep each item to one or two short sentences (at most 200 characters) and each title to a few words.
- If the data is too sparse for a section, return fewer items (or an empty array) rather than padding with generic advice.
- Respond ONLY with a JSON object of shape {"analysis": string[], "predictions": string[], "optimizations": [{"title": string, "detail": string, "estimatedMonthlySaving": number|null}], "watchouts": [{"title": string, "detail": string}]}. No markdown, no preamble.`;

export interface FinancialReviewRecommendation {
  title: string;
  detail: string;
  estimatedMonthlySaving: number | null;
}

export interface FinancialReviewWatchout {
  title: string;
  detail: string;
}

export interface FinancialReviewResult {
  month: string;
  monthsAnalyzed: string[];
  analysis: string[];
  predictions: string[];
  optimizations: FinancialReviewRecommendation[];
  watchouts: FinancialReviewWatchout[];
  generatedAt: string;
}

/** Per-month expense locked into installments and recurring bills. */
interface CommittedByMonth {
  installments: number;
  recurring: number;
}

const pct = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

@Injectable()
export class GetFinancialReviewUseCase {
  constructor(
    @Inject(FINANCIAL_REVIEW_DAO) private readonly dao: IFinancialReviewDao,
    private readonly monthlySummary: GetMonthlySummaryUseCase,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, month: string, locale?: string): Promise<FinancialReviewResult> {
    const { year, month: m } = parseMonthString(month);
    // Local midnight on day 1 so the month round-trips through toMonthString,
    // which reads locally, without TZ drift at either end of the month.
    const baseDate = new Date(year, m - 1, 1);

    // Oldest first, selected month last — reads chronologically in the prompt.
    const months = Array.from({ length: MONTHS_ANALYZED }, (_, i) =>
      toMonthString(addMonths(baseDate, i - (MONTHS_ANALYZED - 1))),
    );

    const perMonth = await Promise.all(
      months.map((mo) =>
        Promise.all([this.monthlySummary.execute(userId, mo), this.committedForMonth(userId, mo)]),
      ),
    );
    const summaries = perMonth.map(([summary]) => summary);

    const snapshot = {
      selectedMonth: month,
      monthsAnalyzed: months,
      language: languageName(locale),
      months: perMonth.map(([summary, committed]) => this.compactMonth(summary, committed)),
      categoryTrends: this.categoryTrends(summaries),
    };

    const result = await this.ai.complete({
      role: "smart",
      system: `${SYSTEM_PROMPT}\n\nWrite the review in ${snapshot.language}.`,
      // The language again at the end: a small local model weighs the end of
      // the prompt most, and without this line it answered in Chinese.
      messages: [
        {
          role: "user",
          content: `${JSON.stringify(snapshot)}\n\nWrite every text in the JSON in ${snapshot.language}.`,
        },
      ],
      // The schema's limits fit in about 1,500 tokens; the rest is a margin so
      // the JSON is never cut off.
      maxTokens: 2000,
      jsonSchema: REVIEW_SCHEMA,
    });

    return {
      month,
      monthsAnalyzed: months,
      ...this.parseReview(result.text),
      generatedAt: new Date().toISOString(),
    };
  }

  /** Expense already locked into parcelas / recurring bills for one month. */
  private async committedForMonth(userId: string, month: string): Promise<CommittedByMonth> {
    const { year, month: m } = parseMonthString(month);
    const range = getMonthRange(year, m);

    const txns = await this.dao.listCommittedExpenses(userId, range);

    let installments = 0;
    let recurring = 0;
    for (const t of txns) {
      const amount = t.amount;
      if (t.installmentPurchaseId) installments += amount;
      else recurring += amount;
    }
    return { installments: round2(installments), recurring: round2(recurring) };
  }

  private compactMonth(
    summary: Awaited<ReturnType<GetMonthlySummaryUseCase["execute"]>>,
    committed: CommittedByMonth,
  ) {
    const lockedIn = round2(committed.installments + committed.recurring);
    return {
      month: summary.month,
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      balance: summary.balance,
      totalInvestments: summary.totalInvestments,
      savingsRatePct: pct(summary.balance, summary.totalIncome),
      expensesByCategory: [...summary.expensesByCategory]
        .sort((a, b) => b.total - a.total)
        .slice(0, 10)
        .map((c) => ({ name: c.categoryName, total: c.total })),
      installmentExpenses: committed.installments,
      recurringExpenses: committed.recurring,
      lockedInSharePct: pct(lockedIn, summary.totalExpenses),
      overdueExpenses: summary.plannedVsRealized.overdueExpenses,
      budgetGroups: summary.budgetGroupSummary.map((bg) => ({
        name: bg.name,
        spent: bg.actual,
        target: bg.monthlyTarget,
      })),
    };
  }

  /**
   * Deterministic per-category trend across the window, so the model grounds
   * its claims in computed numbers instead of doing its own arithmetic.
   */
  private categoryTrends(
    summaries: Array<Awaited<ReturnType<GetMonthlySummaryUseCase["execute"]>>>,
  ) {
    const byCategory = new Map<string, number[]>();
    summaries.forEach((s, i) => {
      for (const c of s.expensesByCategory) {
        const series =
          byCategory.get(c.categoryName) ?? new Array<number>(summaries.length).fill(0);
        series[i] = round2((series[i] ?? 0) + c.total);
        byCategory.set(c.categoryName, series);
      }
    });

    const half = Math.floor(summaries.length / 2);
    const avg = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

    return [...byCategory.entries()]
      .map(([name, series]) => {
        const firstHalfAvg = round2(avg(series.slice(0, half)));
        const secondHalfAvg = round2(avg(series.slice(half)));
        return {
          name,
          monthlyTotals: series,
          monthlyAverage: round2(avg(series)),
          monthsPresent: series.filter((v) => v > 0).length,
          firstHalfAvg,
          secondHalfAvg,
          trendPct: pct(secondHalfAvg - firstHalfAvg, firstHalfAvg),
        };
      })
      .sort((a, b) => b.monthlyAverage - a.monthlyAverage)
      .slice(0, 12);
  }

  private parseReview(
    text: string,
  ): Pick<FinancialReviewResult, "analysis" | "predictions" | "optimizations" | "watchouts"> {
    const parsed = parseModelJson(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      return {
        analysis: this.strings(obj.analysis, REVIEW_LIMITS.analysis),
        predictions: this.strings(obj.predictions, REVIEW_LIMITS.predictions),
        optimizations: this.recommendations(obj.optimizations, REVIEW_LIMITS.optimizations),
        watchouts: this.watchoutItems(obj.watchouts, REVIEW_LIMITS.watchouts),
      };
    }

    // Model ignored the JSON contract: salvage the text as analysis lines.
    const lines = stripCodeFences(text)
      .split("\n")
      .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
      .filter((s) => s.length > 0)
      .slice(0, REVIEW_LIMITS.analysis);
    return { analysis: lines, predictions: [], optimizations: [], watchouts: [] };
  }

  private strings(value: unknown, max: number): string[] {
    if (!Array.isArray(value)) return [];
    return value
      .map((x) => String(x).trim())
      .filter((s) => s.length > 0)
      .slice(0, max);
  }

  private recommendations(value: unknown, max: number): FinancialReviewRecommendation[] {
    if (!Array.isArray(value)) return [];
    return value
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map((x) => ({
        title: modelText(x.title).trim(),
        detail: modelText(x.detail).trim(),
        estimatedMonthlySaving:
          typeof x.estimatedMonthlySaving === "number" && Number.isFinite(x.estimatedMonthlySaving)
            ? round2(x.estimatedMonthlySaving)
            : null,
      }))
      .filter((x) => x.title.length > 0 || x.detail.length > 0)
      .slice(0, max);
  }

  private watchoutItems(value: unknown, max: number): FinancialReviewWatchout[] {
    if (!Array.isArray(value)) return [];
    return value
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map((x) => ({
        title: modelText(x.title).trim(),
        detail: modelText(x.detail).trim(),
      }))
      .filter((x) => x.title.length > 0 || x.detail.length > 0)
      .slice(0, max);
  }
}
