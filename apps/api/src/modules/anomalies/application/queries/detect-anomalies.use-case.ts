import { Inject, Injectable } from "@nestjs/common";
import { parseMonthString, getMonthRange } from "@arcula/shared-utils";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { modelJsonObjects } from "../../../../infrastructure/ai/model-json";
import { isPortuguese, languageName } from "../../../../infrastructure/i18n/locale";
import {
  ANOMALY_DAO,
  type AnomalyMonthExpenseRow,
  type IAnomalyDao,
} from "../daos/anomaly.dao.interface";

type AnomalyType = "duplicate" | "high_amount";
type Severity = "info" | "warning";

interface Candidate {
  transactionId: string;
  type: AnomalyType;
  title: string;
  amount: number;
  categoryName: string;
  categoryAverage?: number;
}

export interface Anomaly {
  transactionId: string;
  type: AnomalyType;
  severity: Severity;
  title: string;
  amount: number;
  message: string;
}

export interface AnomaliesResult {
  month: string;
  anomalies: Anomaly[];
  generatedAt: string;
}

const MAX_CANDIDATES = 12;
const HIGH_AMOUNT_FACTOR = 2;

const SYSTEM_PROMPT = `You review candidate spending anomalies for a personal-finance app (Brazil, BRL).
Each candidate is a transaction flagged as a possible duplicate charge or an unusually high amount for its category.
For each, decide whether it's worth surfacing to the user, set a severity, and write a one-sentence explanation.

Rules:
- keep=false for obvious false positives (e.g. a "high amount" that's only marginally above average, or an expected recurring bill).
- severity: "warning" for likely duplicates or large outliers; "info" otherwise.
- message: one short, concrete sentence citing the amount/category. Encouraging, not alarmist.
- Respond ONLY with a JSON array: [{"index":<n>,"keep":<bool>,"severity":"info|warning","message":"<text>"}]. No markdown.`;

function normalize(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

function fallbackMessage(c: Candidate, locale: string | undefined): string {
  const pt = isPortuguese(locale);
  if (c.type === "duplicate") {
    return pt ? "Possível cobrança duplicada neste mês." : "Possible duplicate charge this month.";
  }
  return pt
    ? `Acima do normal para ${c.categoryName}.`
    : `Higher than usual for ${c.categoryName}.`;
}

@Injectable()
export class DetectAnomaliesUseCase {
  constructor(
    @Inject(ANOMALY_DAO) private readonly dao: IAnomalyDao,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, month: string, locale?: string): Promise<AnomaliesResult> {
    const candidates = await this.findCandidates(userId, month);
    if (candidates.length === 0) {
      return { month, anomalies: [], generatedAt: new Date().toISOString() };
    }

    const anomalies = this.ai.isEnabled()
      ? await this.refineWithAi(candidates, locale)
      : candidates.map((c): Anomaly => ({
          transactionId: c.transactionId,
          type: c.type,
          severity: c.type === "duplicate" ? "warning" : "info",
          title: c.title,
          amount: c.amount,
          message: fallbackMessage(c, locale),
        }));

    return { month, anomalies, generatedAt: new Date().toISOString() };
  }

  private async findCandidates(userId: string, month: string): Promise<Candidate[]> {
    const { year, month: m } = parseMonthString(month);
    const { start, end } = getMonthRange(year, m);
    const historyStart = getMonthRange(m <= 3 ? year - 1 : year, ((m - 4 + 12) % 12) + 1).start;

    const [monthTx, historyTx] = await Promise.all([
      this.dao.listMonthExpenses(userId, { start, end }),
      this.dao.listPriorExpenses(userId, { start: historyStart, before: start }),
    ]);

    // Average expense amount per category over the prior window.
    const sums = new Map<string, { total: number; count: number }>();
    for (const t of historyTx) {
      const s = sums.get(t.categoryId) ?? { total: 0, count: 0 };
      s.total += t.amount;
      s.count += 1;
      sums.set(t.categoryId, s);
    }
    const avgFor = (categoryId: string): number => {
      const s = sums.get(categoryId);
      return s && s.count > 0 ? s.total / s.count : 0;
    };

    const candidates: Candidate[] = [];
    const seen = new Set<string>(); // transactionId+type guard

    // Duplicates: same normalized title + amount appearing more than once in the month.
    const groups = new Map<string, AnomalyMonthExpenseRow[]>();
    for (const t of monthTx) {
      const key = `${normalize(t.title)}|${t.amount}`;
      const arr = groups.get(key) ?? [];
      arr.push(t);
      groups.set(key, arr);
    }
    for (const arr of groups.values()) {
      if (arr.length < 2) continue;
      for (const t of arr.slice(1)) {
        const id = `${t.id}|duplicate`;
        if (seen.has(id)) continue;
        seen.add(id);
        candidates.push({
          transactionId: t.id,
          type: "duplicate",
          title: t.title,
          amount: t.amount,
          categoryName: t.categoryName,
        });
      }
    }

    // High amounts vs category history.
    for (const t of monthTx) {
      const avg = avgFor(t.categoryId);
      const amount = t.amount;
      if (avg > 0 && amount > HIGH_AMOUNT_FACTOR * avg) {
        const id = `${t.id}|high_amount`;
        if (seen.has(id)) continue;
        seen.add(id);
        candidates.push({
          transactionId: t.id,
          type: "high_amount",
          title: t.title,
          amount,
          categoryName: t.categoryName,
          categoryAverage: Math.round(avg),
        });
      }
    }

    return candidates.slice(0, MAX_CANDIDATES);
  }

  private async refineWithAi(candidates: Candidate[], locale?: string): Promise<Anomaly[]> {
    const { text } = await this.ai.complete({
      role: "fast",
      system: `${SYSTEM_PROMPT}\n\nWrite messages in ${languageName(locale)}.`,
      messages: [
        {
          role: "user",
          content: JSON.stringify({ candidates: candidates.map((c, index) => ({ index, ...c })) }),
        },
      ],
      maxTokens: 700,
    });

    const decisions = this.parse(text);
    const byIndex = new Map(decisions.map((d) => [d.index, d]));

    const anomalies: Anomaly[] = [];
    candidates.forEach((c, index) => {
      const d = byIndex.get(index);
      // Default to keeping when the model omitted a decision for this candidate.
      if (d && d.keep === false) return;
      anomalies.push({
        transactionId: c.transactionId,
        type: c.type,
        severity: d?.severity ?? (c.type === "duplicate" ? "warning" : "info"),
        title: c.title,
        amount: c.amount,
        message: d?.message?.trim() || fallbackMessage(c, locale),
      });
    });
    return anomalies;
  }

  private parse(
    text: string,
  ): { index: number; keep?: boolean; severity?: Severity; message?: string }[] {
    return modelJsonObjects(text).flatMap((x) =>
      typeof x.index === "number"
        ? [
            {
              index: x.index,
              keep: typeof x.keep === "boolean" ? x.keep : undefined,
              severity: x.severity === "warning" || x.severity === "info" ? x.severity : undefined,
              message: typeof x.message === "string" ? x.message : undefined,
            },
          ]
        : [],
    );
  }
}
