import { z } from "zod";
import type { PurchaseList, PurchaseListItem } from "@arcula/shared-types";
import { toMonthString } from "@arcula/shared-utils";
import {
  createPurchaseListItemSchema,
  createPurchaseListSchema,
  planPurchaseListSchema,
  type PlanPurchaseListInput,
} from "@arcula/shared-validators";
import { nextMonthKey } from "@/lib/planned-month-key";

export type ListFormValues = z.input<typeof createPurchaseListSchema>;
export type ItemFormValues = z.input<typeof createPurchaseListItemSchema>;

/** The create/rename form's starting values: blank, or the list being renamed. */
export function listFormValues(list?: Pick<PurchaseList, "name" | "notes">): ListFormValues {
  return { name: list?.name ?? "", notes: list?.notes ?? "" };
}

/** The edit-item form's starting values; empty text fields stay "" so the inputs are controlled. */
export function itemFormValues(item: PurchaseListItem): ItemFormValues {
  return {
    name: item.name,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    bought: item.bought,
    store: item.store ?? "",
    link: item.link ?? "",
    notes: item.notes ?? "",
  };
}

/** A price field: blank means free (0), so a quick add can be just a name. */
export function parsePriceInput(value: unknown): number {
  if (value === "" || value == null) return 0;
  return Number(value);
}

/** A quantity field: blank means one. */
export function parseQuantityInput(value: unknown): number {
  if (value === "" || value == null) return 1;
  return Number(value);
}

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * The "Add to month" form: which list (the wishlist's picker; fixed when opened
 * from a list), the month as `YYYY-MM` from a month input, and the wishlist's
 * own term and tier. Messages are i18n keys in the `purchaseLists` namespace.
 */
export const planListFormSchema = planPurchaseListSchema.omit({ plannedDate: true }).extend({
  listId: z.string().min(1, "listRequired"),
  month: z.string().regex(MONTH_KEY, "monthRequired"),
});

export type PlanListFormValues = z.input<typeof planListFormSchema>;
export type PlanListFormOutput = z.output<typeof planListFormSchema>;

/** What `POST /purchase-lists/:id/plan` takes; the date travels as `YYYY-MM-DD` (UTC midnight). */
export type PlanListPayload = { plannedDate: string } & Pick<
  PlanPurchaseListInput,
  "category" | "tier"
>;

/** The month a new plan defaults to: the one after `today`'s. */
export function defaultPlanMonth(today: Date = new Date()): string {
  return nextMonthKey(toMonthString(today));
}

/** The plan form's starting values, with the list and month prefilled when known. */
export function planFormValues(
  prefill: { listId?: string; month?: string },
  today: Date = new Date(),
): PlanListFormValues {
  return {
    listId: prefill.listId ?? "",
    month: prefill.month ?? defaultPlanMonth(today),
    category: "SHORT_TERM",
    tier: "ESSENTIAL",
  };
}

/** The plan request: the list it targets and the body. A list's entry lands on the 1st. */
export function toPlanRequest(values: PlanListFormOutput): { id: string; data: PlanListPayload } {
  return {
    id: values.listId,
    data: { plannedDate: `${values.month}-01`, category: values.category, tier: values.tier },
  };
}
