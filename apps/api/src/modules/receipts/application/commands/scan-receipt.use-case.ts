import { Inject, Injectable } from "@nestjs/common";
import { CategoryType } from "@arcula/shared-types";
import type { ScanReceiptInput } from "@arcula/shared-validators";
import { AI_PROVIDER, type IAiProvider } from "../../../../infrastructure/ai/ai-provider.interface";
import { parseModelJson } from "../../../../infrastructure/ai/model-json";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../../categories/domain/repositories/category.repository.interface";

export interface ReceiptExtractionResult {
  merchant: string | null;
  amount: number | null;
  date: string | null;
  suggestedCategoryId: string | null;
  suggestedCategoryName: string | null;
}

const SYSTEM_PROMPT = `You extract structured data from a photo of a purchase receipt for a personal-finance app (Brazil, BRL).
Read the image and return the merchant name, the total amount paid, the purchase date, and the best-matching expense category id from the provided list.

Rules:
- amount: the grand total actually paid, as a number (no currency symbol). null if unreadable.
- date: the purchase date as YYYY-MM-DD. null if not visible.
- merchant: the store/vendor name, or null.
- suggestedCategoryId: choose the single best id from the provided categories, or null if none fits.
- Respond ONLY with compact JSON: {"merchant":...,"amount":...,"date":...,"suggestedCategoryId":...}. No markdown, no prose.
- These are suggestions for a human to review — be accurate, do not guess wildly.`;

const EMPTY: ReceiptExtractionResult = {
  merchant: null,
  amount: null,
  date: null,
  suggestedCategoryId: null,
  suggestedCategoryName: null,
};

@Injectable()
export class ScanReceiptUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY) private readonly categoryRepo: ICategoryRepository,
    @Inject(AI_PROVIDER) private readonly ai: IAiProvider,
  ) {}

  async execute(userId: string, input: ScanReceiptInput): Promise<ReceiptExtractionResult> {
    // A text-only model (most local ones) cannot read the photo.
    if (!this.ai.isEnabled() || !this.ai.info().vision) return EMPTY;

    const categories = await this.categoryRepo.findByUserIdAndType(userId, CategoryType.EXPENSE);

    const { text } = await this.ai.completeWithImage({
      role: "vision",
      system: SYSTEM_PROMPT,
      prompt: JSON.stringify({ categories: categories.map((c) => ({ id: c.id, name: c.name })) }),
      image: { data: input.image, mediaType: input.mediaType },
      maxTokens: 300,
    });

    const parsed = this.parse(text);
    if (!parsed) return EMPTY;

    // Validate the suggested category against the user's own set (no hallucinated ids).
    const match = parsed.suggestedCategoryId
      ? categories.find((c) => c.id === parsed.suggestedCategoryId)
      : undefined;

    return {
      merchant:
        typeof parsed.merchant === "string" && parsed.merchant.trim()
          ? parsed.merchant.trim()
          : null,
      amount: typeof parsed.amount === "number" && parsed.amount > 0 ? parsed.amount : null,
      date:
        typeof parsed.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
          ? parsed.date
          : null,
      suggestedCategoryId: match?.id ?? null,
      suggestedCategoryName: match?.name ?? null,
    };
  }

  private parse(text: string): Record<string, unknown> | null {
    const obj = parseModelJson(text);
    return obj && typeof obj === "object" ? (obj as Record<string, unknown>) : null;
  }
}
