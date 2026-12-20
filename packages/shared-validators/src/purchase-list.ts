import { z } from "zod";
import { MAX_ID_LIST, MAX_MONEY } from "./limits";

/** Empty string from a form field means "no value". */
const optionalText = (max: number) =>
  z.preprocess((v) => (v === "" ? null : v), z.string().max(max).nullable().optional());

const optionalUrl = z.preprocess(
  (v) => (v === "" ? null : v),
  z.string().url().max(2000).nullable().optional(),
);

export const MAX_LIST_ITEM_QUANTITY = 9999;

export const createPurchaseListSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  notes: optionalText(500),
});

export const updatePurchaseListSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  notes: optionalText(500),
});

export const createPurchaseListItemSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  unitPrice: z.number().min(0, "Price must be positive").max(MAX_MONEY),
  quantity: z.number().int().min(1).max(MAX_LIST_ITEM_QUANTITY).default(1),
  bought: z.boolean().default(false),
  store: optionalText(100),
  link: optionalUrl,
  notes: optionalText(500),
});

export const updatePurchaseListItemSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  unitPrice: z.number().min(0).max(MAX_MONEY).optional(),
  quantity: z.number().int().min(1).max(MAX_LIST_ITEM_QUANTITY).optional(),
  bought: z.boolean().optional(),
  store: optionalText(100),
  link: optionalUrl,
  notes: optionalText(500),
});

export const reorderPurchaseListItemsSchema = z.object({
  orderedIds: z.array(z.string().uuid()).max(MAX_ID_LIST),
});

/** Tick (or untick) every item of a list in one request: "mark all as bought". */
export const setPurchaseListItemsBoughtSchema = z.object({
  bought: z.boolean(),
});

/**
 * Plan a list into a month: creates the one wishlist entry that stands for it.
 * Term and tier are the wishlist's own axes and default like a new wishlist item.
 */
export const planPurchaseListSchema = z.object({
  plannedDate: z.coerce.date(),
  category: z.enum(["SHORT_TERM", "LONG_TERM"]).default("SHORT_TERM"),
  tier: z.enum(["ESSENTIAL", "QUALITY_OF_LIFE", "LUXURY"]).default("ESSENTIAL"),
});

export type CreatePurchaseListInput = z.infer<typeof createPurchaseListSchema>;
export type UpdatePurchaseListInput = z.infer<typeof updatePurchaseListSchema>;
export type CreatePurchaseListItemInput = z.infer<typeof createPurchaseListItemSchema>;
export type UpdatePurchaseListItemInput = z.infer<typeof updatePurchaseListItemSchema>;
export type ReorderPurchaseListItemsInput = z.infer<typeof reorderPurchaseListItemsSchema>;
export type PlanPurchaseListInput = z.infer<typeof planPurchaseListSchema>;
export type SetPurchaseListItemsBoughtInput = z.infer<typeof setPurchaseListItemsBoughtSchema>;
