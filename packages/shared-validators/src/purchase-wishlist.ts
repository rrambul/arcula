import { z } from "zod";
import { WISHLIST_PAYMENT_METHODS } from "@arcula/shared-types";
import { MAX_ID_LIST, MAX_INSTALLMENTS, MAX_MONEY } from "./limits";

// How the user plans to pay; an empty string from a <select> coerces to null (not decided).
const paymentMethod = z.preprocess(
  (v) => (v === "" ? null : v),
  z.enum(WISHLIST_PAYMENT_METHODS).nullable().optional(),
);

// How many installments the price is split into; left out on create = 1, paid in one go.
const installments = z
  .number()
  .int("Installments must be a whole number")
  .min(1, "Minimum 1 installment")
  .max(MAX_INSTALLMENTS, `Maximum ${MAX_INSTALLMENTS} installments`);

export const createPurchaseWishlistItemSchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
  description: z.string().max(500).nullable().optional(),
  price: z.number().min(0, "Price must be positive").max(MAX_MONEY),
  category: z.enum(["SHORT_TERM", "LONG_TERM"]).default("SHORT_TERM"),
  tier: z.enum(["ESSENTIAL", "QUALITY_OF_LIFE", "LUXURY"]).default("ESSENTIAL"),
  paymentMethod,
  installments: installments.optional(),
  plannedDate: z.coerce.date(),
  position: z.number().int().min(0).optional(),
  // Optional link to a goal (fund); empty string from a <select> coerces to null.
  fundId: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
});

export const updatePurchaseWishlistItemSchema = z.object({
  title: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  price: z.number().min(0).max(MAX_MONEY).optional(),
  category: z.enum(["SHORT_TERM", "LONG_TERM"]).optional(),
  tier: z.enum(["ESSENTIAL", "QUALITY_OF_LIFE", "LUXURY"]).optional(),
  paymentMethod,
  installments: installments.optional(),
  plannedDate: z.coerce.date().optional(),
  position: z.number().int().min(0).optional(),
  purchased: z.boolean().optional(),
  fundId: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
  // Link to (or unlink from) the transaction that represents this purchase.
  transactionId: z.preprocess(
    (v) => (v === "" ? null : v),
    z.string().uuid().nullable().optional(),
  ),
});

export const reorderPurchaseWishlistSchema = z.object({
  orderedIds: z.array(z.string().uuid()).max(MAX_ID_LIST),
});

/**
 * Schedule a wishlist item: either link an existing transaction (`transactionId`)
 * or create a new planned expense for it (`categoryId` — the rest is derived from
 * the item). Exactly one of the two must be provided.
 */
export const scheduleWishlistItemSchema = z
  .object({
    transactionId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
  })
  .refine((v) => (v.transactionId ? !v.categoryId : !!v.categoryId), {
    message: "Provide either transactionId (link) or categoryId (create), not both",
  });

export type CreatePurchaseWishlistItemInput = z.infer<typeof createPurchaseWishlistItemSchema>;
export type UpdatePurchaseWishlistItemInput = z.infer<typeof updatePurchaseWishlistItemSchema>;
export type ReorderPurchaseWishlistInput = z.infer<typeof reorderPurchaseWishlistSchema>;
export type ScheduleWishlistItemInput = z.infer<typeof scheduleWishlistItemSchema>;
