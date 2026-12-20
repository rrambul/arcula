import { describe, expect, it } from "vitest";
import {
  CategoryType,
  RecurrenceFrequency,
  TransactionStatus,
  TransactionType,
} from "@arcula/shared-types";

import { makeTransaction } from "../../test-utils";
import {
  buildTransactionPayload,
  canSaveTransaction,
  categoryTypeFor,
  initialTransactionForm,
  statusFor,
  transactionDatesValid,
  type TransactionFormState,
} from "./transaction-form";

function form(overrides: Partial<TransactionFormState> = {}): TransactionFormState {
  return {
    ...initialTransactionForm(undefined, new Date("2026-06-10T12:00:00.000Z")),
    title: "Lunch",
    amount: "30",
    categoryId: "category-1",
    ...overrides,
  };
}

describe("initialTransactionForm", () => {
  it("starts a new transaction as a realized one-time expense dated today", () => {
    expect(initialTransactionForm(undefined, new Date("2026-06-10T12:00:00.000Z"))).toEqual({
      type: TransactionType.EXPENSE,
      realized: true,
      title: "",
      amount: "",
      categoryId: null,
      dateValue: "2026-06-10",
      description: "",
      tagsText: "",
      creditCardId: null,
      fundId: null,
      recurring: false,
      frequency: RecurrenceFrequency.MONTHLY,
      recurrenceEnd: "",
    });
  });

  it("prefills every field from an existing transaction", () => {
    const existing = makeTransaction({
      type: TransactionType.RECEIVABLE,
      status: TransactionStatus.PLANNED,
      title: "Salary",
      amount: 5000,
      categoryId: "category-9",
      date: new Date("2026-06-05"),
      description: "June",
      tags: ["work", "monthly"],
      creditCardId: "card-1",
      fundId: "fund-1",
      recurrenceFrequency: RecurrenceFrequency.YEARLY,
    });
    expect(initialTransactionForm(existing)).toEqual({
      type: TransactionType.RECEIVABLE,
      realized: false,
      title: "Salary",
      amount: "5000",
      categoryId: "category-9",
      dateValue: "2026-06-05",
      description: "June",
      tagsText: "work, monthly",
      creditCardId: "card-1",
      fundId: "fund-1",
      recurring: true,
      frequency: RecurrenceFrequency.YEARLY,
      recurrenceEnd: "",
    });
  });

  it("treats a paid existing transaction as realized and a null description as empty", () => {
    const f = initialTransactionForm(
      makeTransaction({ status: TransactionStatus.PAID, description: null }),
    );
    expect(f.realized).toBe(true);
    expect(f.description).toBe("");
    expect(f.recurring).toBe(false);
  });

  it("opens a series row without a frequency as recurring, so saving keeps it in its series", () => {
    const f = initialTransactionForm(
      makeTransaction({ recurringGroupId: "group-1", recurrenceFrequency: null }),
    );
    expect(f.recurring).toBe(true);
    expect(f.frequency).toBe(RecurrenceFrequency.MONTHLY);
  });
});

describe("categoryTypeFor", () => {
  it("maps the transaction type to its category type", () => {
    expect(categoryTypeFor(TransactionType.EXPENSE)).toBe(CategoryType.EXPENSE);
    expect(categoryTypeFor(TransactionType.RECEIVABLE)).toBe(CategoryType.RECEIVABLE);
  });
});

describe("statusFor", () => {
  it("is PAID or RECEIVED when realized, PLANNED otherwise", () => {
    expect(statusFor(TransactionType.EXPENSE, true)).toBe(TransactionStatus.PAID);
    expect(statusFor(TransactionType.RECEIVABLE, true)).toBe(TransactionStatus.RECEIVED);
    expect(statusFor(TransactionType.EXPENSE, false)).toBe(TransactionStatus.PLANNED);
    expect(statusFor(TransactionType.RECEIVABLE, false)).toBe(TransactionStatus.PLANNED);
  });
});

describe("canSaveTransaction", () => {
  it("needs a title, a positive amount, a category and nothing in flight", () => {
    expect(canSaveTransaction(form(), false)).toBe(true);
    expect(canSaveTransaction(form(), true)).toBe(false);
    expect(canSaveTransaction(form({ title: "   " }), false)).toBe(false);
    expect(canSaveTransaction(form({ amount: "0" }), false)).toBe(false);
    expect(canSaveTransaction(form({ amount: "abc" }), false)).toBe(false);
    expect(canSaveTransaction(form({ categoryId: null }), false)).toBe(false);
  });
});

describe("buildTransactionPayload", () => {
  it("returns null without a category", () => {
    expect(buildTransactionPayload(form({ categoryId: null }))).toBeNull();
  });

  it("builds a one-time payload without recurrence fields", () => {
    const payload = buildTransactionPayload(
      form({
        title: "  Lunch  ",
        amount: "30,5",
        description: "   ",
        tagsText: "work, team",
        creditCardId: "card-1",
        fundId: "fund-1",
      }),
    );
    expect(payload).toEqual({
      title: "Lunch",
      amount: 30.5,
      categoryId: "category-1",
      type: TransactionType.EXPENSE,
      status: TransactionStatus.PAID,
      date: "2026-06-10T00:00:00.000Z",
      description: null,
      tags: ["work", "team"],
      creditCardId: "card-1",
      fundId: "fund-1",
    });
    expect(payload).not.toHaveProperty("recurrenceFrequency");
  });

  it("adds recurrence fields when recurring", () => {
    expect(
      buildTransactionPayload(
        form({
          recurring: true,
          frequency: RecurrenceFrequency.YEARLY,
          recurrenceEnd: "2027-01-01",
        }),
      ),
    ).toMatchObject({
      recurrenceFrequency: RecurrenceFrequency.YEARLY,
      recurrenceEndDate: "2027-01-01T00:00:00.000Z",
    });
    expect(buildTransactionPayload(form({ recurring: true }))).toMatchObject({
      recurrenceFrequency: RecurrenceFrequency.MONTHLY,
      recurrenceEndDate: null,
    });
  });

  it("sends explicit recurrence nulls for a one-time edit, so the API clears them", () => {
    const payload = buildTransactionPayload(form({ recurring: false }), { editing: true });
    expect(payload).toMatchObject({ recurrenceFrequency: null, recurrenceEndDate: null });
  });

  it("keeps the recurrence fields of a recurring edit", () => {
    expect(
      buildTransactionPayload(form({ recurring: true, frequency: RecurrenceFrequency.YEARLY }), {
        editing: true,
      }),
    ).toMatchObject({ recurrenceFrequency: RecurrenceFrequency.YEARLY, recurrenceEndDate: null });
  });

  it("reads a pt-BR amount into the payload", () => {
    expect(buildTransactionPayload(form({ amount: "1.234,56" }))?.amount).toBe(1234.56);
  });

  it("trims the description and plans an unrealized income", () => {
    expect(
      buildTransactionPayload(
        form({ type: TransactionType.RECEIVABLE, realized: false, description: " notes " }),
      ),
    ).toMatchObject({ description: "notes", status: TransactionStatus.PLANNED });
  });
});

describe("transactionDatesValid", () => {
  it("accepts a valid date and a blank or valid end date", () => {
    expect(transactionDatesValid(form())).toBe(true);
    expect(transactionDatesValid(form({ recurring: true, recurrenceEnd: "" }))).toBe(true);
    expect(transactionDatesValid(form({ recurring: true, recurrenceEnd: "2026-12-31" }))).toBe(
      true,
    );
  });

  it("rejects a malformed or impossible date", () => {
    expect(transactionDatesValid(form({ dateValue: "2026-13-45" }))).toBe(false);
    expect(transactionDatesValid(form({ dateValue: "" }))).toBe(false);
  });

  it("rejects a bad end date only on a recurring transaction", () => {
    expect(transactionDatesValid(form({ recurring: true, recurrenceEnd: "2026-02-30" }))).toBe(
      false,
    );
    expect(transactionDatesValid(form({ recurring: false, recurrenceEnd: "2026-02-30" }))).toBe(
      true,
    );
  });
});
