import { Inject, Injectable } from "@nestjs/common";
import { CategoryType } from "@arcula/shared-types";
import type { SuggestCategoryInput } from "@arcula/shared-validators";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { parseModelJson } from "../../../../infrastructure/ai/model-json";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../../categories/domain/repositories/category.repository.interface";

const SYSTEM_PROMPT = `You categorize a single personal-finance transaction.
You receive a transaction title (and optional description) plus a list of the user's categories with ids.
Pick the single best-matching category id from the list, or null if none reasonably fits.
Respond ONLY with compact JSON: {"categoryId": "<id or null>", "confidence": <0-1>}.
No markdown, no extra keys, no prose. confidence reflects how sure you are.`;

export interface CategorySuggestionResult {
  categoryId: string | null;
  categoryName: string | null;
  confidence: number;
}

@Injectable()
export class SuggestCategoryUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY) private readonly categoryRepo: ICategoryRepository,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, input: SuggestCategoryInput): Promise<CategorySuggestionResult> {
    const empty: CategorySuggestionResult = { categoryId: null, categoryName: null, confidence: 0 };

    if (!this.ai.isEnabled()) return empty;

    // The input's `type` is a TransactionType; the two enums share their keys,
    // so the lookup converts it to the CategoryType the repository takes.
    const categories = await this.categoryRepo.findByUserIdAndType(
      userId,
      CategoryType[input.type],
    );
    if (categories.length === 0) return empty;

    const payload = {
      title: input.title,
      description: input.description ?? null,
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
    };

    const { text } = await this.ai.complete({
      role: "fast",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: JSON.stringify(payload) }],
      maxTokens: 60,
    });

    const parsed = this.parse(text);
    if (!parsed?.categoryId) return empty;

    // Guard against hallucinated ids — only accept one that exists for this user/type.
    const match = categories.find((c) => c.id === parsed.categoryId);
    if (!match) return empty;

    return {
      categoryId: match.id,
      categoryName: match.name,
      confidence: Math.max(0, Math.min(1, parsed.confidence ?? 0)),
    };
  }

  private parse(text: string): { categoryId: string | null; confidence?: number } | null {
    // Unparseable means no suggestion
    const parsed = parseModelJson(text);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    const id = obj.categoryId;
    return {
      categoryId: typeof id === "string" && id.length > 0 ? id : null,
      confidence: typeof obj.confidence === "number" ? obj.confidence : undefined,
    };
  }
}
