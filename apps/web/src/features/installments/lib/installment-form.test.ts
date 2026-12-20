import { describe, it, expect } from "vitest";
import type { InstallmentPurchase } from "@arcula/shared-types";
import type { CreateInstallmentPurchaseInput } from "@arcula/shared-validators";
import { makeInstallmentPurchase } from "@/test-utils";
import {
  editInstallmentPurchaseSchema,
  withCurrentFirstDate,
  elapsedInstallmentCount,
  emptyInstallmentForm,
  initialInstallmentForm,
  installmentEditPayload,
  installmentFormValues,
  reshapeDiff,
  sameDay,
} from "./installment-form";

const purchase = (overrides: Record<string, unknown> = {}) =>
  makeInstallmentPurchase(overrides) as unknown as InstallmentPurchase;

const formData = (
  overrides: Partial<CreateInstallmentPurchaseInput> = {},
): CreateInstallmentPurchaseInput => ({
  title: "Laptop",
  description: null,
  totalAmount: 1200,
  numInstallments: 12,
  firstInstallmentDate: new Date("2026-01-15"),
  categoryId: "",
  creditCardId: "",
  fundId: "",
  markElapsedAsPaid: true,
  isPlanned: false,
  ...overrides,
});

describe("editInstallmentPurchaseSchema", () => {
  const editSchema = editInstallmentPurchaseSchema;

  it("accepts the edit form's values with the category left blank", () => {
    expect(editSchema.safeParse(formData()).success).toBe(true);
  });

  it("applies the create rules to everything the edit form shows", () => {
    expect(editSchema.safeParse(formData({ title: "" })).success).toBe(false);
    expect(editSchema.safeParse(formData({ totalAmount: 0 })).success).toBe(false);
    expect(editSchema.safeParse(formData({ numInstallments: 0 })).success).toBe(false);
    expect(editSchema.safeParse(formData({ numInstallments: 49 })).success).toBe(false);
  });

  it("reads a cleared first date as the plan's current one, so a title-only edit still saves", () => {
    const values = withCurrentFirstDate(
      formData({ firstInstallmentDate: new Date("nope") }),
      "2026-01-15T00:00:00.000Z",
    );
    const parsed = editSchema.safeParse(values);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.firstInstallmentDate.toISOString().slice(0, 10)).toBe("2026-01-15");
  });

  it("keeps a date the user typed", () => {
    const typed = new Date("2026-03-01T00:00:00.000Z");
    expect(
      withCurrentFirstDate(formData({ firstInstallmentDate: typed }), "2026-01-15")
        .firstInstallmentDate,
    ).toBe(typed);
  });

  it("still rejects a card or goal id that is not a uuid", () => {
    expect(editSchema.safeParse(formData({ creditCardId: "card-1" })).success).toBe(false);
    expect(
      editSchema.safeParse(formData({ creditCardId: "11111111-1111-4111-8111-111111111111" }))
        .success,
    ).toBe(true);
  });
});

describe("sameDay", () => {
  it("treats a blank or invalid date input as unchanged", () => {
    expect(sameDay(null, "2026-01-15")).toBe(true);
    expect(sameDay(undefined, "2026-01-15")).toBe(true);
    expect(sameDay(new Date("not a date"), "2026-01-15")).toBe(true);
  });

  it("compares by calendar day whether the other side is a Date or a string", () => {
    expect(sameDay(new Date("2026-01-15"), "2026-01-15")).toBe(true);
    expect(sameDay(new Date("2026-01-15"), new Date("2026-01-15T00:00:00.000Z"))).toBe(true);
    expect(sameDay(new Date("2026-01-16"), "2026-01-15")).toBe(false);
  });
});

describe("initialInstallmentForm / emptyInstallmentForm", () => {
  it("starts a new purchase with two installments, today and the paid-elapsed offer on", () => {
    const values = emptyInstallmentForm(undefined);
    expect(values).toMatchObject({
      title: "",
      description: null,
      totalAmount: 0,
      numInstallments: 2,
      categoryId: "",
      markElapsedAsPaid: true,
      isPlanned: false,
    });
    expect(values.firstInstallmentDate).toBeInstanceOf(Date);
  });

  it("pre-selects the card the dialog was opened from", () => {
    expect(emptyInstallmentForm("card-1").creditCardId).toBe("card-1");
    expect(initialInstallmentForm("card-1").creditCardId).toBe("card-1");
  });

  it("leaves the selects unset as null before the first open and as '' on (re)open", () => {
    expect(initialInstallmentForm(undefined)).toMatchObject({ creditCardId: null, fundId: null });
    expect(emptyInstallmentForm(undefined)).toMatchObject({ creditCardId: "", fundId: "" });
  });
});

describe("installmentFormValues", () => {
  it("maps the purchase onto the form, with unset links as ''", () => {
    const values = installmentFormValues(
      purchase({
        title: "Sofa",
        description: "Living room",
        totalAmount: 900,
        numInstallments: 3,
        isPlanned: true,
      }),
    );
    expect(values).toMatchObject({
      title: "Sofa",
      description: "Living room",
      totalAmount: 900,
      numInstallments: 3,
      categoryId: "",
      creditCardId: "",
      fundId: "",
      markElapsedAsPaid: true,
      isPlanned: true,
    });
    expect(values.firstInstallmentDate.toISOString().slice(0, 10)).toBe("2026-01-15");
  });

  it("keeps the linked card and goal", () => {
    expect(
      installmentFormValues(purchase({ creditCardId: "card-1", fundId: "fund-1" })),
    ).toMatchObject({
      creditCardId: "card-1",
      fundId: "fund-1",
    });
  });
});

describe("elapsedInstallmentCount", () => {
  const today = new Date("2026-04-10T12:00:00.000Z");

  it("counts the installments dated strictly before today (UTC)", () => {
    // Jan 10, Feb 10, Mar 10 are past; Apr 10 is today and does not count.
    expect(elapsedInstallmentCount(1200, 6, new Date("2026-01-10"), today)).toBe(3);
  });

  it("is 0 when every installment is in the future", () => {
    expect(elapsedInstallmentCount(1200, 6, new Date("2026-05-10"), today)).toBe(0);
  });

  it("is 0 without a usable first date or installment count", () => {
    expect(elapsedInstallmentCount(1200, 6, null, today)).toBe(0);
    expect(elapsedInstallmentCount(1200, 6, new Date("nope"), today)).toBe(0);
    expect(elapsedInstallmentCount(1200, 0, new Date("2026-01-10"), today)).toBe(0);
    expect(elapsedInstallmentCount(1200, Number.NaN, new Date("2026-01-10"), today)).toBe(0);
  });

  it("does not depend on the amount being filled in yet", () => {
    expect(elapsedInstallmentCount(0, 3, new Date("2026-01-10"), today)).toBe(3);
  });
});

describe("reshapeDiff", () => {
  const original = purchase({ numInstallments: 12, firstInstallmentDate: "2026-01-15" });

  it("is empty when neither the count nor the first date changed", () => {
    expect(reshapeDiff(formData(), original)).toEqual({});
  });

  it("carries only the number of installments when that is what changed", () => {
    expect(reshapeDiff(formData({ numInstallments: 6 }), original)).toEqual({ numInstallments: 6 });
  });

  it("carries the first date when it moved to another day", () => {
    const moved = new Date("2026-02-01");
    expect(reshapeDiff(formData({ firstInstallmentDate: moved }), original)).toEqual({
      firstInstallmentDate: moved,
    });
  });

  it("does not read a cleared date input as a reschedule", () => {
    expect(
      reshapeDiff(formData({ firstInstallmentDate: null as unknown as Date }), original),
    ).toEqual({});
  });
});

describe("installmentEditPayload", () => {
  it("sends the straight-edit fields, with unset selects as null", () => {
    expect(installmentEditPayload(formData({ description: "Notes" }))).toEqual({
      title: "Laptop",
      description: "Notes",
      totalAmount: 1200,
      creditCardId: null,
      fundId: null,
    });
  });

  it("keeps a chosen card and goal", () => {
    expect(
      installmentEditPayload(formData({ creditCardId: "card-1", fundId: "fund-1" })),
    ).toMatchObject({
      creditCardId: "card-1",
      fundId: "fund-1",
    });
  });
});
