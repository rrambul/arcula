import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ImportPreviewInput } from "@arcula/shared-validators";
import type { ImportPreview, ImportRow } from "@arcula/shared-types";
import { CategoryType, TransactionType } from "@arcula/shared-types";
import { parseDelimited, detectDelimiter, detectInstallment } from "@arcula/shared-utils";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../../categories/domain/repositories/category.repository.interface";
import { IMPORT_PREVIEW_DAO, type IImportPreviewDao } from "../daos/import-preview.dao.interface";
import {
  detectDecimalSeparator,
  nonEmpty,
  parseAmount,
  parseDate,
  parseModelObject,
  toInt,
} from "../import-parsing";

/** Hard cap on rows we surface in one preview (the commit schema caps at 1000). */
const MAX_ROWS = 1000;

interface ColumnMapping {
  hasHeader: boolean;
  dateIndex: number;
  descriptionIndex: number;
  amountIndex: number;
  dateFormat: string;
  decimalSeparator: "." | ",";
  /** When true, a negative amount means an expense (typical bank export). */
  negativeIsExpense: boolean;
  cardName: string | null;
  cardBrand: string | null;
}

const MAPPING_PROMPT = `You configure a CSV importer for a Brazilian personal-finance app (pt-BR, BRL).
You receive a few rows (header may be absent) from a bank or credit-card statement CSV, already split into cells.
Identify which 0-based column holds the date, the description/merchant, and the signed amount, plus the formats.
Respond ONLY with compact JSON, no markdown:
{"hasHeader":bool,"dateIndex":int,"descriptionIndex":int,"amountIndex":int,"dateFormat":"DD/MM/YYYY"|"YYYY-MM-DD"|"MM/DD/YYYY","decimalSeparator":"."|",","negativeIsExpense":bool,"cardName":string|null,"cardBrand":string|null}
- negativeIsExpense: true when negative amounts mean spending (typical bank export); for card statements where charges are positive, set false.
- cardName/cardBrand: only when clearly stated in the file, else null.`;

/** The category type a row of each transaction type can be filed under. */
const CATEGORY_TYPE_FOR: Record<TransactionType, CategoryType> = {
  [TransactionType.EXPENSE]: CategoryType.EXPENSE,
  [TransactionType.RECEIVABLE]: CategoryType.RECEIVABLE,
};

/** What the model matched a statement line to. */
interface CategorySuggestion {
  id: string;
  name: string;
  type: CategoryType;
}

const CATEGORIZE_PROMPT = `You categorize Brazilian bank/credit-card statement lines for a personal-finance app.
You receive a list of transaction descriptions and the user's categories (id + name).
Map each description to the single best-fitting category id, or null if none reasonably fits.
Respond ONLY with compact JSON: an object whose keys are the exact descriptions and whose values are a category id or null. No markdown, no prose.`;

@Injectable()
export class PreviewImportUseCase {
  private readonly logger = new Logger(PreviewImportUseCase.name);

  constructor(
    @Inject(CATEGORY_REPOSITORY) private readonly categoryRepo: ICategoryRepository,
    @Inject(IMPORT_PREVIEW_DAO) private readonly dao: IImportPreviewDao,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, input: ImportPreviewInput): Promise<ImportPreview> {
    const warnings: string[] = [];
    const delimiter = detectDelimiter(input.csv);
    const grid = parseDelimited(input.csv, delimiter);

    if (grid.length === 0) {
      return {
        rows: [],
        detectedCard: null,
        warnings: ["The file appears to be empty."],
        aiAssisted: false,
      };
    }

    const aiEnabled = this.ai.isEnabled();
    const mapping = aiEnabled
      ? ((await this.inferMapping(grid)) ?? this.heuristicMapping(grid))
      : this.heuristicMapping(grid);

    const dataRows = mapping.hasHeader ? grid.slice(1) : grid;
    const decimalSeparator =
      detectDecimalSeparator(dataRows.map((cells) => cells[mapping.amountIndex] ?? "")) ??
      mapping.decimalSeparator;
    const rows: ImportRow[] = [];

    for (const cells of dataRows) {
      if (rows.length >= MAX_ROWS) {
        warnings.push(`Only the first ${MAX_ROWS} rows were imported.`);
        break;
      }

      const rawDate = cells[mapping.dateIndex]?.trim() ?? "";
      const rawDesc = cells[mapping.descriptionIndex]?.trim() ?? "";
      const rawAmount = cells[mapping.amountIndex]?.trim() ?? "";
      if (!rawDate && !rawAmount) continue;

      const date = parseDate(rawDate, mapping.dateFormat);
      const signed = parseAmount(rawAmount, decimalSeparator);
      if (date === null || signed === null || signed === 0) continue;

      const isExpense = mapping.negativeIsExpense ? signed < 0 : signed > 0;
      // Bounded before the regex scan so a pathological cell can't stall the request.
      const installmentInfo = detectInstallment(rawDesc.slice(0, 200));
      const title = (installmentInfo?.cleanTitle || rawDesc || "Imported transaction").slice(
        0,
        100,
      );

      rows.push({
        id: String(rows.length),
        date,
        title,
        description: null,
        amount: Math.abs(signed),
        type: isExpense ? TransactionType.EXPENSE : TransactionType.RECEIVABLE,
        suggestedCategoryId: null,
        suggestedCategoryName: null,
        installment: installmentInfo
          ? { number: installmentInfo.number, total: installmentInfo.total }
          : null,
        duplicate: false,
      });
    }

    if (rows.length === 0) {
      warnings.push("No rows could be read. Check the file format or map the columns manually.");
      return {
        rows: [],
        detectedCard: this.detectedCard(mapping),
        warnings,
        aiAssisted: aiEnabled,
      };
    }

    const categorized = await this.categorize(userId, rows, aiEnabled);
    warnings.push(...categorized.warnings);
    const flagged = await this.flagDuplicates(userId, categorized.rows);

    return {
      rows: flagged,
      detectedCard: this.detectedCard(mapping),
      warnings,
      aiAssisted: aiEnabled,
    };
  }

  private detectedCard(m: ColumnMapping): ImportPreview["detectedCard"] {
    return m.cardName || m.cardBrand ? { name: m.cardName, brand: m.cardBrand } : null;
  }

  private async inferMapping(grid: string[][]): Promise<ColumnMapping | null> {
    try {
      const { text } = await this.ai.complete({
        role: "smart",
        system: MAPPING_PROMPT,
        messages: [{ role: "user", content: JSON.stringify({ rows: grid.slice(0, 15) }) }],
        maxTokens: 300,
      });
      const obj = parseModelObject(text);
      if (!obj) return null;
      return {
        hasHeader: obj.hasHeader !== false,
        dateIndex: toInt(obj.dateIndex, 0),
        descriptionIndex: toInt(obj.descriptionIndex, 1),
        amountIndex: toInt(obj.amountIndex, 2),
        dateFormat: typeof obj.dateFormat === "string" ? obj.dateFormat : "DD/MM/YYYY",
        decimalSeparator: obj.decimalSeparator === "." ? "." : ",",
        negativeIsExpense: obj.negativeIsExpense !== false,
        cardName: nonEmpty(obj.cardName),
        cardBrand: nonEmpty(obj.cardBrand),
      };
    } catch (err) {
      this.logger.warn(
        `AI column mapping failed: ${err instanceof Error ? err.message : "unknown"}`,
      );
      return null;
    }
  }

  /** Fallback when AI is off or the mapping call fails: guess by header keywords. */
  private heuristicMapping(grid: string[][]): ColumnMapping {
    const header = (grid[0] ?? []).map((h) => h.toLowerCase());
    const firstCell = header[0] ?? "";
    const hasHeader = header.some((h) => /[a-z]/.test(h)) && !/^\d/.test(firstCell);
    const find = (...keys: string[]) => header.findIndex((h) => keys.some((k) => h.includes(k)));

    const dateIndex = find("date", "data");
    const descIndex = find("desc", "histor", "lanc", "estabelec", "title", "merchant", "memo");
    const amountIndex = find("amount", "valor", "value", "montante", "debito");

    return {
      hasHeader,
      dateIndex: dateIndex >= 0 ? dateIndex : 0,
      descriptionIndex: descIndex >= 0 ? descIndex : 1,
      amountIndex: amountIndex >= 0 ? amountIndex : 2,
      dateFormat: "DD/MM/YYYY",
      decimalSeparator: ",",
      negativeIsExpense: true,
      cardName: null,
      cardBrand: null,
    };
  }

  /** The rows with the model's category suggestions applied, plus what the user should know. */
  private async categorize(
    userId: string,
    rows: readonly ImportRow[],
    aiEnabled: boolean,
  ): Promise<{ rows: ImportRow[]; warnings: string[] }> {
    const categories = await this.categoryRepo.findAllByUserId(userId);
    if (categories.length === 0) {
      return {
        rows: [...rows],
        warnings: ["No categories yet — create some to enable auto-categorization."],
      };
    }
    if (!aiEnabled) return { rows: [...rows], warnings: [] };

    const byId = new Map(categories.map((c) => [c.id, c]));
    const uniqueTitles = [...new Set(rows.map((r) => r.title))];
    const titleToCategory = new Map<string, CategorySuggestion>();

    const chunkSize = 60;
    for (let i = 0; i < uniqueTitles.length; i += chunkSize) {
      const chunk = uniqueTitles.slice(i, i + chunkSize);
      try {
        const { text } = await this.ai.complete({
          role: "fast",
          system: CATEGORIZE_PROMPT,
          messages: [
            {
              role: "user",
              content: JSON.stringify({
                categories: categories.map((c) => ({ id: c.id, name: c.name })),
                descriptions: chunk,
              }),
            },
          ],
          maxTokens: 1500,
        });
        const obj = parseModelObject(text);
        if (obj) {
          for (const [desc, id] of Object.entries(obj)) {
            const cat = typeof id === "string" ? byId.get(id) : undefined;
            if (cat) titleToCategory.set(desc, { id: cat.id, name: cat.name, type: cat.type });
          }
        }
      } catch (err) {
        this.logger.warn(
          `AI categorization chunk failed: ${err instanceof Error ? err.message : "unknown"}`,
        );
      }
    }

    return {
      rows: rows.map((row) => {
        const cat = titleToCategory.get(row.title);
        // Only apply a suggestion whose type matches the row (expense vs income).
        if (!cat || cat.type !== CATEGORY_TYPE_FOR[row.type]) return row;
        return { ...row, suggestedCategoryId: cat.id, suggestedCategoryName: cat.name };
      }),
      warnings: [],
    };
  }

  /** Pre-flag rows that already exist (same day, amount and title) so the UI excludes them. */
  private async flagDuplicates(userId: string, rows: readonly ImportRow[]): Promise<ImportRow[]> {
    const dates = rows.map((r) => r.date).sort();
    const min = new Date(`${dates[0]}T00:00:00.000Z`);
    const max = new Date(`${dates[dates.length - 1]}T23:59:59.999Z`);

    const existing = await this.dao.listTransactionsInRange(userId, { start: min, end: max });

    const key = (date: string, amount: number, title: string) =>
      `${date}|${Math.round(amount * 100)}|${title.trim().toLowerCase()}`;
    const seen = new Set(
      existing.map((t) => key(t.date.toISOString().slice(0, 10), t.amount, t.title)),
    );

    return rows.map((row) =>
      seen.has(key(row.date, row.amount, row.title)) ? { ...row, duplicate: true } : row,
    );
  }
}
