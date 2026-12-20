import { describe, it, expect } from "vitest";
import { MAX_MONEY, MAX_ID_LIST, MONTH_REGEX } from "./limits";
import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionQuerySchema,
  copyMonthSchema,
} from "./transaction";
import { createCreditCardSchema } from "./credit-card";
import { createFundSchema, updateFundSchema, createFundContributionSchema } from "./fund";
import {
  createPurchaseWishlistItemSchema,
  updatePurchaseWishlistItemSchema,
  reorderPurchaseWishlistSchema,
} from "./purchase-wishlist";
import {
  createBudgetGroupSchema,
  updateBudgetGroupSchema,
  assignCategoriesSchema,
  assignInvestmentsSchema,
  assignFundsSchema,
  setBudgetGroupMonthlyTargetSchema,
} from "./budget-group";
import {
  createInstallmentPurchaseSchema,
  updateInstallmentPurchaseSchema,
  rescheduleInstallmentPurchaseSchema,
} from "./installment-purchase";
import {
  createInvestmentSchema,
  updateInvestmentSchema,
  createContributionSchema,
  createMovementSchema,
} from "./investment";
import { importCommitRowSchema, importCommitSchema } from "./import";

const UUID = "11111111-1111-4111-8111-111111111111";
const OVER = MAX_MONEY + 0.01;

describe("limits constants", () => {
  it("MAX_MONEY sits one order below the Decimal(12,2) ceiling", () => {
    expect(MAX_MONEY).toBe(999_999_999.99);
    expect(MAX_MONEY * 10).toBeLessThan(10_000_000_000);
  });

  it("MONTH_REGEX accepts only real months", () => {
    expect(MONTH_REGEX.test("2026-01")).toBe(true);
    expect(MONTH_REGEX.test("2026-12")).toBe(true);
    expect(MONTH_REGEX.test("2026-00")).toBe(false);
    expect(MONTH_REGEX.test("2026-13")).toBe(false);
    expect(MONTH_REGEX.test("2026-1")).toBe(false);
    expect(MONTH_REGEX.test("2026/01")).toBe(false);
  });
});

/**
 * Every money field: the cap is accepted, one cent above it is rejected, and
 * whatever lower bound the field already had still holds.
 */
describe("money upper bounds", () => {
  const cases: Array<{ name: string; parse: (amount: number) => unknown; lower?: number }> = [
    {
      name: "transaction.amount",
      parse: (amount) =>
        createTransactionSchema.parse({
          categoryId: UUID,
          title: "x",
          amount,
          date: "2026-01-01",
          type: "EXPENSE",
          status: "PAID",
        }),
      lower: 0,
    },
    {
      name: "transaction (update).amount",
      parse: (amount) => updateTransactionSchema.parse({ amount }),
      lower: 0,
    },
    {
      name: "creditCard.creditLimit",
      parse: (creditLimit) =>
        createCreditCardSchema.parse({ name: "x", creditLimit, closingDay: 1, dueDay: 10 }),
      lower: 0,
    },
    {
      name: "fund.amount",
      parse: (amount) => createFundSchema.parse({ name: "x", amount, date: "2026-01-01" }),
      lower: -1,
    },
    {
      name: "fund.targetAmount",
      parse: (targetAmount) =>
        createFundSchema.parse({ name: "x", amount: 1, targetAmount, date: "2026-01-01" }),
      lower: 0,
    },
    {
      name: "fund (update).targetAmount",
      parse: (targetAmount) => updateFundSchema.parse({ targetAmount }),
      lower: 0,
    },
    {
      name: "fundContribution.amount",
      parse: (amount) => createFundContributionSchema.parse({ amount, date: "2026-01-01" }),
      lower: 0,
    },
    {
      name: "wishlist.price",
      parse: (price) =>
        createPurchaseWishlistItemSchema.parse({ title: "x", price, plannedDate: "2026-01-01" }),
      lower: -1,
    },
    {
      name: "wishlist (update).price",
      parse: (price) => updatePurchaseWishlistItemSchema.parse({ price }),
      lower: -1,
    },
    {
      name: "budgetGroup.monthlyTarget",
      parse: (monthlyTarget) => createBudgetGroupSchema.parse({ name: "x", monthlyTarget }),
      lower: 0,
    },
    {
      name: "budgetGroup (update).monthlyTarget",
      parse: (monthlyTarget) => updateBudgetGroupSchema.parse({ monthlyTarget }),
      lower: 0,
    },
    {
      name: "budgetGroupMonthlyTarget.amount",
      parse: (amount) => setBudgetGroupMonthlyTargetSchema.parse({ month: "2026-01", amount }),
      lower: 0,
    },
    {
      name: "installmentPurchase.totalAmount",
      parse: (totalAmount) =>
        createInstallmentPurchaseSchema.parse({
          title: "x",
          totalAmount,
          numInstallments: 2,
          firstInstallmentDate: "2026-01-01",
          categoryId: UUID,
        }),
      lower: 0,
    },
    {
      name: "installmentPurchase (update).totalAmount",
      parse: (totalAmount) => updateInstallmentPurchaseSchema.parse({ totalAmount }),
      lower: 0,
    },
    {
      name: "installmentPurchase (reschedule).totalAmount",
      parse: (totalAmount) => rescheduleInstallmentPurchaseSchema.parse({ totalAmount }),
      lower: 0,
    },
    {
      name: "investment.amount",
      parse: (amount) =>
        createInvestmentSchema.parse({ name: "x", type: "TREASURY", amount, date: "2026-01-01" }),
      lower: 0,
    },
    {
      name: "investment.currentValue",
      parse: (currentValue) =>
        createInvestmentSchema.parse({
          name: "x",
          type: "TREASURY",
          amount: 1,
          date: "2026-01-01",
          currentValue,
        }),
      lower: -1,
    },
    {
      name: "investment.targetValue",
      parse: (targetValue) => updateInvestmentSchema.parse({ targetValue }),
      lower: 0,
    },
    {
      name: "investment.unitPrice",
      parse: (unitPrice) => updateInvestmentSchema.parse({ unitPrice }),
      lower: -1,
    },
    {
      name: "investment.quantity",
      parse: (quantity) => updateInvestmentSchema.parse({ quantity }),
      lower: -1,
    },
    {
      name: "investmentContribution.amount",
      parse: (amount) => createContributionSchema.parse({ amount, date: "2026-01-01" }),
      lower: 0,
    },
    {
      name: "investmentMovement.amount",
      parse: (amount) => createMovementSchema.parse({ type: "APORTE", amount, date: "2026-01-01" }),
      lower: 0,
    },
    {
      name: "importRow.amount",
      parse: (amount) =>
        importCommitRowSchema.parse({
          categoryId: UUID,
          title: "x",
          amount,
          date: "2026-01-01",
          type: "EXPENSE",
          status: "PAID",
        }),
      lower: 0,
    },
    {
      name: "importCommit.newCard.creditLimit",
      parse: (creditLimit) =>
        importCommitSchema.parse({
          newCard: { name: "x", creditLimit, closingDay: 1, dueDay: 10 },
          rows: [
            {
              categoryId: UUID,
              title: "x",
              amount: 1,
              date: "2026-01-01",
              type: "EXPENSE",
              status: "PAID",
            },
          ],
        }),
      lower: 0,
    },
  ];

  it.each(cases)("$name accepts MAX_MONEY and rejects a cent above it", ({ parse, lower }) => {
    expect(() => parse(MAX_MONEY)).not.toThrow();
    expect(() => parse(OVER)).toThrow();
    expect(() => parse(Number.MAX_SAFE_INTEGER)).toThrow();
    if (lower !== undefined) expect(() => parse(lower)).toThrow();
  });
});

describe("id list upper bounds", () => {
  const ids = (n: number) => Array.from({ length: n }, () => UUID);

  it.each([
    [
      "assignCategoriesSchema",
      (list: string[]) => assignCategoriesSchema.parse({ categoryIds: list }),
    ],
    [
      "assignInvestmentsSchema",
      (list: string[]) => assignInvestmentsSchema.parse({ investmentIds: list }),
    ],
    ["assignFundsSchema", (list: string[]) => assignFundsSchema.parse({ fundIds: list })],
    [
      "reorderPurchaseWishlistSchema",
      (list: string[]) => reorderPurchaseWishlistSchema.parse({ orderedIds: list }),
    ],
  ])("%s accepts MAX_ID_LIST ids and rejects one more", (_name, parse) => {
    expect(() => parse(ids(MAX_ID_LIST))).not.toThrow();
    expect(() => parse(ids(MAX_ID_LIST + 1))).toThrow();
  });
});

describe("month fields use the strict YYYY-MM regex", () => {
  it("transactionQuerySchema", () => {
    expect(transactionQuerySchema.parse({ month: "2026-12" }).month).toBe("2026-12");
    expect(() => transactionQuerySchema.parse({ month: "2026-13" })).toThrow();
    expect(() => transactionQuerySchema.parse({ month: "2026-00" })).toThrow();
  });

  it("copyMonthSchema", () => {
    expect(() => copyMonthSchema.parse({ fromMonth: "2026-01", toMonth: "2026-02" })).not.toThrow();
    expect(() => copyMonthSchema.parse({ fromMonth: "2026-01", toMonth: "2026-13" })).toThrow();
  });

  it("setBudgetGroupMonthlyTargetSchema", () => {
    expect(() =>
      setBudgetGroupMonthlyTargetSchema.parse({ month: "2026-07", amount: 1 }),
    ).not.toThrow();
    expect(() =>
      setBudgetGroupMonthlyTargetSchema.parse({ month: "2026-99", amount: 1 }),
    ).toThrow();
  });
});
