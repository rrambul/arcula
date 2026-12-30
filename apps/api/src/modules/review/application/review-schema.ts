import type { AiJsonSchema } from "../../../infrastructure/ai/ai-provider.interface";

/** The most items each section may have: the schema enforces them and the parser cuts to them. */
export const REVIEW_LIMITS = {
  analysis: 4,
  predictions: 3,
  optimizations: 4,
  watchouts: 3,
} as const;

/**
 * The longest a title and a text item may be. With these limits the whole
 * answer fits in about 1,500 tokens, so the model cannot be cut off in the
 * middle of the JSON (a 7B model wrote items of 500+ characters without them).
 */
const TITLE_MAX = 60;
const TEXT_MAX = 220;

const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const text = (maxLength: number) => ({ type: "string", maxLength });
const list = (items: unknown, maxItems: number) => ({ type: "array", items, maxItems });

/** The answer the review prompt asks for, as a schema the AI server can enforce. */
export const REVIEW_SCHEMA: AiJsonSchema = {
  name: "financial_review",
  schema: object({
    analysis: list(text(TEXT_MAX), REVIEW_LIMITS.analysis),
    predictions: list(text(TEXT_MAX), REVIEW_LIMITS.predictions),
    optimizations: list(
      object({
        title: text(TITLE_MAX),
        detail: text(TEXT_MAX),
        estimatedMonthlySaving: { type: ["number", "null"] },
      }),
      REVIEW_LIMITS.optimizations,
    ),
    watchouts: list(
      object({ title: text(TITLE_MAX), detail: text(TEXT_MAX) }),
      REVIEW_LIMITS.watchouts,
    ),
  }),
};
