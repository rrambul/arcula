import { z } from "zod";
import type { InstallmentPurchase } from "@arcula/shared-types";
import {
  createInstallmentPurchaseSchema,
  type CreateInstallmentPurchaseInput,
  type RescheduleInstallmentPurchaseInput,
  type UpdateInstallmentPurchaseInput,
} from "@arcula/shared-validators";
import { buildInstallmentSchedule } from "@arcula/shared-utils";
export { installmentPreview, type InstallmentPreview } from "@arcula/shared-utils";

/** Pure helpers behind the installment form dialog (form values, live preview math, edit payloads). */

/**
 * What the edit form validates. The shared update schema covers only the PATCH
 * fields and would strip the plan's shape (numInstallments, firstInstallmentDate),
 * which the edit flow sends through reschedule; the create schema already holds
 * the same rules for every field the edit form shows, so it is reused minus the
 * category, which the edit form neither shows nor sends.
 */
export const editInstallmentPurchaseSchema = createInstallmentPurchaseSchema.extend({
  categoryId: z.string(),
});

/**
 * The edit form's values as the edit schema should see them. A cleared date
 * input reads as an invalid date; editing treats it as "unchanged" (see
 * sameDay), so it validates as the plan's current first date instead of
 * blocking a save that only touches the title.
 */
export function withCurrentFirstDate<T extends { firstInstallmentDate?: unknown }>(
  values: T,
  currentFirstInstallmentDate: Date | string,
): T {
  const date = values.firstInstallmentDate;
  const usable = date instanceof Date ? !Number.isNaN(date.getTime()) : date != null && date !== "";
  return usable
    ? values
    : { ...values, firstInstallmentDate: new Date(currentFirstInstallmentDate) };
}

/**
 * Compares the two dates by calendar day, ignoring how each was parsed. A blank
 * date input parses to null, which counts as "unchanged" — clearing the field
 * shouldn't be read as a request to reschedule the plan.
 */
export function sameDay(a: Date | null | undefined, b: Date | string): boolean {
  if (!a || Number.isNaN(a.getTime())) return true;
  const other = b instanceof Date ? b : new Date(b);
  return a.toISOString().slice(0, 10) === other.toISOString().slice(0, 10);
}

/**
 * The form's values, one shape for both modes: a new purchase (pre-selecting the
 * card the dialog was opened from) or the purchase being edited. Unset selects
 * are null, which the selects show as their empty option.
 */
export function installmentFormDefaults(
  purchase: InstallmentPurchase | undefined,
  defaultCreditCardId?: string,
): CreateInstallmentPurchaseInput {
  if (!purchase) {
    return {
      title: "",
      description: null,
      totalAmount: 0,
      numInstallments: 2,
      firstInstallmentDate: new Date(),
      categoryId: "",
      creditCardId: defaultCreditCardId ?? null,
      fundId: null,
      markElapsedAsPaid: true,
      isPlanned: false,
    };
  }
  return {
    title: purchase.title,
    description: purchase.description,
    totalAmount: purchase.totalAmount,
    numInstallments: purchase.numInstallments,
    firstInstallmentDate: new Date(purchase.firstInstallmentDate),
    categoryId: "",
    creditCardId: purchase.creditCardId,
    fundId: purchase.fundId,
    markElapsedAsPaid: true,
    isPlanned: purchase.isPlanned,
  };
}

/**
 * How many installments fall before today — used to offer marking them paid.
 * Mirrors the backend boundary (strictly-before today's UTC date).
 */
export function elapsedInstallmentCount(
  totalAmount: number,
  numInstallments: number,
  firstInstallmentDate: Date | string | null | undefined,
  now: Date = new Date(),
): number {
  if (!firstInstallmentDate || !Number.isFinite(numInstallments) || numInstallments < 1) {
    return 0;
  }
  const base = new Date(firstInstallmentDate);
  if (isNaN(base.getTime())) return 0;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return buildInstallmentSchedule(totalAmount || 0, numInstallments, base).filter(
    (item) => item.date.getTime() < todayUtc,
  ).length;
}

/**
 * The plan's shape — how many parcelas and when they start — has to go
 * through reschedule, which rebuilds the unpaid tail around whatever has
 * already been paid. Everything else is a straight edit, and re-pricing
 * stays there so changing the total doesn't quietly reset dates the user
 * moved by hand.
 */
export function reshapeDiff(
  data: CreateInstallmentPurchaseInput,
  purchase: Pick<InstallmentPurchase, "numInstallments" | "firstInstallmentDate">,
): RescheduleInstallmentPurchaseInput {
  const shape: RescheduleInstallmentPurchaseInput = {};
  if (data.numInstallments !== purchase.numInstallments) {
    shape.numInstallments = data.numInstallments;
  }
  if (!sameDay(data.firstInstallmentDate, purchase.firstInstallmentDate)) {
    shape.firstInstallmentDate = data.firstInstallmentDate;
  }
  return shape;
}

/** What the edit sends through PATCH: the straight-edit fields, with unset selects as null. */
export function installmentEditPayload(
  data: CreateInstallmentPurchaseInput,
): UpdateInstallmentPurchaseInput {
  return {
    title: data.title,
    description: data.description,
    totalAmount: data.totalAmount,
    creditCardId: data.creditCardId === "" ? null : data.creditCardId,
    fundId: data.fundId === "" ? null : data.fundId,
  };
}
