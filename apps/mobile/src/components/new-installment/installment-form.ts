import {
  installmentPreview as sharedInstallmentPreview,
  type InstallmentPreview,
} from "@arcula/shared-utils";

import type { NewInstallmentPurchase } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, todayInput } from "@/lib/date-input";
import { parseDecimalInput } from "@/lib/decimal-input";

/** Every field the new-installment form edits, as the inputs hold them. */
export interface InstallmentFormState {
  title: string;
  description: string;
  /** Raw total text; accepts a decimal comma. */
  totalAmount: string;
  /** Raw count text. */
  numInstallments: string;
  categoryId: string | null;
  creditCardId: string | null;
  fundId: string | null;
  /** YYYY-MM-DD */
  firstDate: string;
  markElapsedAsPaid: boolean;
  isPlanned: boolean;
}

/** The form's starting values: blank, with the first installment today. */
export function initialInstallmentForm(today: string = todayInput()): InstallmentFormState {
  return {
    title: "",
    description: "",
    totalAmount: "",
    numInstallments: "",
    categoryId: null,
    creditCardId: null,
    fundId: null,
    firstDate: today,
    markElapsedAsPaid: true,
    isPlanned: false,
  };
}

/** True when the form has a title, a positive total, 1+ installments and a category, and nothing is in flight. */
export function canSaveInstallment(form: InstallmentFormState, busy: boolean): boolean {
  return (
    form.title.trim().length > 0 &&
    parseDecimalInput(form.totalAmount) > 0 &&
    Number.parseInt(form.numInstallments, 10) >= 1 &&
    !!form.categoryId &&
    !busy
  );
}

/** True when the first installment date is a real YYYY-MM-DD date. */
export function installmentDatesValid(form: InstallmentFormState): boolean {
  return isValidDateInput(form.firstDate);
}

/** The live preview under the amount fields, or null while it can't be shown yet. */
export interface InstallmentFormPreview extends InstallmentPreview {
  installmentsCount: number;
}

/**
 * Live preview: per-installment amount, the last one's amount (it absorbs the
 * rounding remainder, as the API's parcelas do) and the last due date. The
 * math is shared-utils `installmentPreview`, the same the web form shows.
 */
export function installmentPreview(form: InstallmentFormState): InstallmentFormPreview | null {
  const totalValue = parseDecimalInput(form.totalAmount);
  const installmentsValue = Number.parseInt(form.numInstallments, 10);
  const installmentsCount = Number.isFinite(installmentsValue) ? installmentsValue : 0;
  if (!(totalValue > 0 && installmentsCount >= 1)) return null;
  // The first date is a calendar day at UTC midnight, like the API stores it.
  return {
    installmentsCount,
    ...sharedInstallmentPreview(totalValue, installmentsCount, `${form.firstDate}T00:00:00.000Z`),
  };
}

/**
 * Builds the create payload for the picked `categoryId`. Throws a RangeError
 * when the first installment date is malformed.
 */
export function buildInstallmentPayload(
  form: InstallmentFormState,
  categoryId: string,
): NewInstallmentPurchase {
  return {
    title: form.title.trim(),
    description: form.description.trim() ? form.description.trim() : null,
    totalAmount: parseDecimalInput(form.totalAmount),
    numInstallments: Number.parseInt(form.numInstallments, 10),
    categoryId,
    creditCardId: form.creditCardId,
    fundId: form.fundId,
    firstInstallmentDate: fromDateInput(form.firstDate),
    markElapsedAsPaid: form.markElapsedAsPaid,
    isPlanned: form.isPlanned,
  };
}
