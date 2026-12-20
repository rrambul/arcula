import { describe, expect, it } from "vitest";

import {
  buildInstallmentPayload,
  canSaveInstallment,
  initialInstallmentForm,
  installmentDatesValid,
  installmentPreview,
  type InstallmentFormState,
} from "./installment-form";

function form(overrides: Partial<InstallmentFormState> = {}): InstallmentFormState {
  return {
    ...initialInstallmentForm("2026-01-15"),
    title: "iPhone",
    totalAmount: "6000",
    numInstallments: "12",
    categoryId: "category-1",
    ...overrides,
  };
}

describe("initialInstallmentForm", () => {
  it("starts blank, first installment today, past months marked paid", () => {
    expect(initialInstallmentForm("2026-01-15")).toEqual({
      title: "",
      description: "",
      totalAmount: "",
      numInstallments: "",
      categoryId: null,
      creditCardId: null,
      fundId: null,
      firstDate: "2026-01-15",
      markElapsedAsPaid: true,
      isPlanned: false,
    });
  });

  it("dates the first installment today by default", () => {
    expect(initialInstallmentForm().firstDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("canSaveInstallment", () => {
  it("allows a complete form", () => {
    expect(canSaveInstallment(form(), false)).toBe(true);
  });

  it.each([
    ["a blank title", { title: " " }],
    ["a zero total", { totalAmount: "0" }],
    ["no installments", { numInstallments: "" }],
    ["zero installments", { numInstallments: "0" }],
    ["no category", { categoryId: null }],
  ])("blocks %s", (_label, overrides) => {
    expect(canSaveInstallment(form(overrides), false)).toBe(false);
  });

  it("blocks while a request is in flight", () => {
    expect(canSaveInstallment(form(), true)).toBe(false);
  });
});

describe("installmentPreview", () => {
  it("splits the total and finds the last installment date", () => {
    const preview = installmentPreview(form({ totalAmount: "1000", numInstallments: "3" }));
    expect(preview?.installmentsCount).toBe(3);
    expect(preview?.installmentAmount).toBe(333.33);
    // The last one absorbs the rounding remainder, as the API's parcelas do.
    expect(preview?.lastInstallmentAmount).toBe(333.34);
    expect(preview?.lastDate).toEqual(new Date("2026-03-15T00:00:00.000Z"));
  });

  it("clamps a first date on the 31st to the end of a shorter month", () => {
    const preview = installmentPreview(
      form({ firstDate: "2026-01-31", totalAmount: "300", numInstallments: "2" }),
    );
    expect(preview?.lastDate).toEqual(new Date("2026-02-28T00:00:00.000Z"));
  });

  it("keeps a first date on the 1st on the 1st of the last month", () => {
    const preview = installmentPreview(
      form({ firstDate: "2026-02-01", totalAmount: "300", numInstallments: "3" }),
    );
    expect(preview?.lastDate).toEqual(new Date("2026-04-01T00:00:00.000Z"));
  });

  it("reads a decimal comma in the total", () => {
    expect(
      installmentPreview(form({ totalAmount: "100,50", numInstallments: "1" }))?.installmentAmount,
    ).toBe(100.5);
  });

  it("is null until there is a positive total and a count", () => {
    expect(installmentPreview(form({ totalAmount: "" }))).toBeNull();
    expect(installmentPreview(form({ numInstallments: "" }))).toBeNull();
    expect(installmentPreview(form({ numInstallments: "0" }))).toBeNull();
  });

  it("has no last date while the first date is malformed", () => {
    expect(installmentPreview(form({ firstDate: "2026-1" }))?.lastDate).toBeNull();
  });
});

describe("buildInstallmentPayload", () => {
  it("builds the create payload", () => {
    expect(
      buildInstallmentPayload(
        form({
          title: " iPhone ",
          description: " Pro ",
          totalAmount: "6000,00",
          creditCardId: "card-1",
          fundId: "fund-1",
          markElapsedAsPaid: false,
          isPlanned: true,
        }),
        "category-1",
      ),
    ).toEqual({
      title: "iPhone",
      description: "Pro",
      totalAmount: 6000,
      numInstallments: 12,
      categoryId: "category-1",
      creditCardId: "card-1",
      fundId: "fund-1",
      firstInstallmentDate: "2026-01-15T00:00:00.000Z",
      markElapsedAsPaid: false,
      isPlanned: true,
    });
  });

  it("sends a blank description as null", () => {
    expect(
      buildInstallmentPayload(form({ description: "  " }), "category-1").description,
    ).toBeNull();
  });

  it("throws on a malformed first date", () => {
    expect(() => buildInstallmentPayload(form({ firstDate: "2026-13-45" }), "category-1")).toThrow(
      RangeError,
    );
  });
});

describe("installmentDatesValid", () => {
  it("accepts a valid first installment date", () => {
    expect(installmentDatesValid(form())).toBe(true);
  });

  it("rejects a blank, malformed or impossible first installment date", () => {
    expect(installmentDatesValid(form({ firstDate: "" }))).toBe(false);
    expect(installmentDatesValid(form({ firstDate: "2026-13-45" }))).toBe(false);
    expect(installmentDatesValid(form({ firstDate: "2026-02-30" }))).toBe(false);
  });
});
