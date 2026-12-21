import { describe, it, expect } from "vitest";
import { MovementType, type InvestmentMovement } from "@arcula/shared-types";
import { makeInvestmentMovement } from "@/test-utils";
import { emptyMovementForm, movementFormValues } from "./movement-form";

describe("emptyMovementForm", () => {
  it("starts an aporte dated today, amount blank, recorded as a transaction", () => {
    const values = emptyMovementForm();
    expect(values).toMatchObject({
      type: MovementType.APORTE,
      isPlanned: false,
      recordTransaction: true,
      notes: null,
    });
    expect(Number.isNaN(values.amount)).toBe(true);
    expect(values.date).toBeInstanceOf(Date);
  });
});

describe("movementFormValues", () => {
  it("is the empty form without a movement", () => {
    expect(movementFormValues(undefined)).toMatchObject({ type: MovementType.APORTE });
  });

  it("maps the movement being edited, without the record-transaction choice", () => {
    const movement = makeInvestmentMovement({
      type: MovementType.RESGATE,
      amount: 250,
      date: "2026-03-10",
      isPlanned: true,
      notes: null,
    }) as unknown as InvestmentMovement;
    const values = movementFormValues(movement);
    expect(values).toMatchObject({
      type: MovementType.RESGATE,
      amount: 250,
      isPlanned: true,
      notes: null,
    });
    expect(values.recordTransaction).toBeUndefined();
    expect(values.date.toISOString().slice(0, 10)).toBe("2026-03-10");
  });
});
