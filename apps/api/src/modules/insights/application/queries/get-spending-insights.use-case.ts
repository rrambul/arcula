import { Inject, Injectable } from "@nestjs/common";
import { parseMonthString, toMonthString, addMonths } from "@arcula/shared-utils";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { parseModelJson, stripCodeFences } from "../../../../infrastructure/ai/model-json";
import { languageName } from "../../../../infrastructure/i18n/locale";

const SYSTEM_PROMPT = `You are a friendly, sharp personal-finance assistant for a monthly budgeting app (Brazilian market, currency BRL).
You receive a JSON snapshot of one user's finances: the selected month plus up to three preceding months.
Write 3 to 5 short, specific, actionable insights about their spending and saving.

Rules:
- Be concrete: cite real numbers and category names from the data; compare the selected month to the prior-month average when useful.
- Prioritize what matters: overspending vs budget, large month-over-month swings, savings/investment rate, overdue items.
- One sentence per insight. Encouraging and neutral in tone — never alarmist, never financial advice/recommendations to buy specific products.
- Format currency as R$ with thousands separators.
- Respond ONLY with a JSON array of strings (the insights). No markdown, no preamble, no keys.`;

export interface SpendingInsightsResult {
  month: string;
  insights: string[];
  generatedAt: string;
}

@Injectable()
export class GetSpendingInsightsUseCase {
  constructor(
    private readonly monthlySummary: GetMonthlySummaryUseCase,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, month: string, locale?: string): Promise<SpendingInsightsResult> {
    const { year, month: m } = parseMonthString(month);
    // Local midnight on day 1 so the month round-trips through toMonthString,
    // which reads locally, without TZ drift at either end of the month.
    const baseDate = new Date(year, m - 1, 1);

    const months = [0, -1, -2, -3].map((offset) => toMonthString(addMonths(baseDate, offset)));
    const summaries = await Promise.all(
      months.map((mo) => this.monthlySummary.execute(userId, mo)),
    );

    const current = summaries[0];
    if (!current) throw new Error("The current month's summary is missing");

    const snapshot = {
      selectedMonth: month,
      language: languageName(locale),
      current: this.compact(current),
      previousMonths: summaries.slice(1).map((s) => ({
        month: s.month,
        totalIncome: s.totalIncome,
        totalExpenses: s.totalExpenses,
        balance: s.balance,
        totalInvestments: s.totalInvestments,
      })),
    };

    const result = await this.ai.complete({
      role: "smart",
      system: `${SYSTEM_PROMPT}\n\nWrite the insights in ${snapshot.language}.`,
      messages: [{ role: "user", content: JSON.stringify(snapshot) }],
      maxTokens: 700,
    });

    return {
      month,
      insights: this.parseInsights(result.text),
      generatedAt: new Date().toISOString(),
    };
  }

  private compact(summary: Awaited<ReturnType<GetMonthlySummaryUseCase["execute"]>>) {
    return {
      month: summary.month,
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      balance: summary.balance,
      totalInvestments: summary.totalInvestments,
      topExpenseCategories: [...summary.expensesByCategory]
        .sort((a, b) => b.total - a.total)
        .slice(0, 6)
        .map((c) => ({ name: c.categoryName, total: c.total })),
      budgetGroups: summary.budgetGroupSummary.map((bg) => ({
        name: bg.name,
        spent: bg.actual,
        target: bg.monthlyTarget,
      })),
      plannedVsRealized: summary.plannedVsRealized,
    };
  }

  private parseInsights(text: string): string[] {
    const parsed = parseModelJson(text);
    if (Array.isArray(parsed)) {
      return parsed
        .map((x) => String(x))
        .filter((s) => s.trim().length > 0)
        .slice(0, 5);
    }
    // Not a JSON array: fall through to line-splitting
    return stripCodeFences(text)
      .split("\n")
      .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
      .filter((s) => s.length > 0)
      .slice(0, 5);
  }
}
