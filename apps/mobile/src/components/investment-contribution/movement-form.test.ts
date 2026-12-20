import { describe, expect, it } from "vitest";
import { MovementType } from "@arcula/shared-types";

import {
  buildMovementPayload,
  canSaveMovement,
  initialMovementForm,
  movementDateValid,
  type MovementFormState,
} from "./movement-form";

const NOW = new Date("2026-06-10T12:00:00.000Z");

function form(overrides: Partial<MovementFormState> = {}): MovementFormState {
  return { ...initialMovementForm(NOW), amount: "250", ...overrides };
}

describe("initialMovementForm", () => {
  it("starts as an aporte dated today with nothing else filled", () => {
    expect(initialMovementForm(NOW)).toEqual({
      type: MovementType.APORTE,
      amount: "",
      date: "2026-06-10",
      notes: "",
      planned: false,
    });
  });
});

describe("canSaveMovement", () => {
  it("needs a positive amount", () => {
    expect(canSaveMovement(form({ amount: "" }), false)).toBe(false);
    expect(canSaveMovement(form({ amount: "0" }), false)).toBe(false);
    expect(canSaveMovement(form({ amount: "abc" }), false)).toBe(false);
    expect(canSaveMovement(form({ amount: "1.234,56" }), false)).toBe(true);
  });

  it("is false while a request is in flight", () => {
    expect(canSaveMovement(form(), true)).toBe(false);
  });
});

describe("movementDateValid", () => {
  it("accepts a real date and rejects a malformed or impossible one", () => {
    expect(movementDateValid(form({ date: "2026-03-15" }))).toBe(true);
    expect(movementDateValid(form({ date: "2026-13-45" }))).toBe(false);
    expect(movementDateValid(form({ date: "" }))).toBe(false);
  });
});

describe("buildMovementPayload", () => {
  it("parses the amount, converts the date and nulls a blank note", () => {
    expect(buildMovementPayload(form({ amount: "1.234,56", date: "2026-03-15" }))).toEqual({
      type: MovementType.APORTE,
      amount: 1234.56,
      date: "2026-03-15T00:00:00.000Z",
      isPlanned: false,
      notes: null,
    });
  });

  it("keeps the type, the planned flag and a trimmed note", () => {
    expect(
      buildMovementPayload(
        form({ type: MovementType.RESGATE, planned: true, notes: "  Monthly buy  " }),
      ),
    ).toMatchObject({ type: MovementType.RESGATE, isPlanned: true, notes: "Monthly buy" });
  });
});
