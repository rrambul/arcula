import { Inject, Injectable } from "@nestjs/common";
import { parseMonthString, toMonthString, addMonths } from "@arcula/shared-utils";
import { GetMonthlySummaryUseCase } from "../../../summary/application/queries/get-monthly-summary.use-case";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { modelJsonObjects } from "../../../../infrastructure/ai/model-json";
import { languageName } from "../../../../infrastructure/i18n/locale";

const SYSTEM_PROMPT = `You recommend monthly budget targets for a personal-finance app (Brazil, BRL).
You receive a list of the user's budget groups, each with its current target and recent monthly actual spending.
For each group, recommend a sensible monthly target (BRL, a positive number) and a one-sentence rationale.

Rules:
- Base the target on recent actuals and the trend (rising/falling). Don't just copy the average — leave a little headroom if spending is volatile, trim if there's consistent slack vs the current target.
- Keep targets realistic and round to a clean number (nearest 10 or 50).
- rationale: one short sentence, concrete, encouraging, in the requested language.
- Respond ONLY with a JSON array: [{"budgetGroupId":"<id>","recommendedTarget":<number>,"rationale":"<text>"}].
- Include every budget group exactly once. No markdown, no extra keys.`;

interface GroupHistory {
  budgetGroupId: string;
  name: string;
  currentTarget: number;
  recentMonthlyActuals: number[];
}

export interface BudgetRecommendationResult {
  month: string;
  recommendations: {
    budgetGroupId: string;
    name: string;
    currentTarget: number;
    recommendedTarget: number;
    rationale: string;
  }[];
  generatedAt: string;
}

/** Average rounded to the nearest 10, min 0. */
function baseline(actuals: number[]): number {
  if (actuals.length === 0) return 0;
  const avg = actuals.reduce((a, b) => a + b, 0) / actuals.length;
  return Math.round(avg / 10) * 10;
}

@Injectable()
export class GetBudgetRecommendationsUseCase {
  constructor(
    private readonly monthlySummary: GetMonthlySummaryUseCase,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(
    userId: string,
    month: string,
    locale?: string,
  ): Promise<BudgetRecommendationResult> {
    const { year, month: m } = parseMonthString(month);
    const baseDate = new Date(year, m - 1, 1);
    const months = [0, -1, -2].map((offset) => toMonthString(addMonths(baseDate, offset)));

    const summaries = await Promise.all(
      months.map((mo) => this.monthlySummary.execute(userId, mo)),
    );

    // Build per-group history. Current month (summaries[0]) defines the set + current targets.
    const current = summaries[0];
    if (!current) throw new Error("The current month's summary is missing");
    const groups: GroupHistory[] = current.budgetGroupSummary.map((bg) => ({
      budgetGroupId: bg.budgetGroupId,
      name: bg.name,
      currentTarget: bg.monthlyTarget,
      recentMonthlyActuals: summaries
        .map((s) => s.budgetGroupSummary.find((g) => g.budgetGroupId === bg.budgetGroupId)?.actual)
        .filter((a): a is number => typeof a === "number"),
    }));

    if (groups.length === 0) {
      return { month, recommendations: [], generatedAt: new Date().toISOString() };
    }

    const aiByGroup = await this.aiRecommendations(groups, locale);

    const recommendations = groups.map((g) => {
      const ai = aiByGroup.get(g.budgetGroupId);
      const recommendedTarget =
        ai && ai.recommendedTarget > 0
          ? Math.round(ai.recommendedTarget)
          : baseline(g.recentMonthlyActuals);
      return {
        budgetGroupId: g.budgetGroupId,
        name: g.name,
        currentTarget: g.currentTarget,
        recommendedTarget,
        rationale: ai?.rationale ?? "",
      };
    });

    return { month, recommendations, generatedAt: new Date().toISOString() };
  }

  private async aiRecommendations(
    groups: GroupHistory[],
    locale?: string,
  ): Promise<Map<string, { recommendedTarget: number; rationale: string }>> {
    const result = new Map<string, { recommendedTarget: number; rationale: string }>();
    if (!this.ai.isEnabled()) return result;

    const { text } = await this.ai.complete({
      role: "smart",
      system: `${SYSTEM_PROMPT}\n\nWrite rationales in ${languageName(locale)}.`,
      messages: [{ role: "user", content: JSON.stringify({ groups }) }],
      maxTokens: 800,
    });

    const valid = new Set(groups.map((g) => g.budgetGroupId));
    for (const item of this.parse(text)) {
      if (valid.has(item.budgetGroupId)) {
        result.set(item.budgetGroupId, {
          recommendedTarget: item.recommendedTarget,
          rationale: item.rationale,
        });
      }
    }
    return result;
  }

  private parse(
    text: string,
  ): { budgetGroupId: string; recommendedTarget: number; rationale: string }[] {
    return modelJsonObjects(text).flatMap((x) =>
      typeof x.budgetGroupId === "string"
        ? [
            {
              budgetGroupId: x.budgetGroupId,
              recommendedTarget: typeof x.recommendedTarget === "number" ? x.recommendedTarget : 0,
              rationale: typeof x.rationale === "string" ? x.rationale : "",
            },
          ]
        : [],
    );
  }
}
