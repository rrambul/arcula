import { describe, it, expect } from "vitest";
import { computeBalanceDelta } from "./dashboard-metrics";

describe("computeBalanceDelta", () => {
  it("hides the chip until the previous month loads", () => {
    const d = computeBalanceDelta(500, undefined);
    expect(d.show).toBe(false);
    expect(d.delta).toBe(500);
  });

  it("hides the chip when the balance did not move", () => {
    expect(computeBalanceDelta(300, { balance: 300 }).show).toBe(false);
  });

  it("reports an upward move as an amount", () => {
    expect(computeBalanceDelta(1500, { balance: 1000 })).toEqual({
      delta: 500,
      up: true,
      show: true,
    });
  });

  it("reports a downward move", () => {
    expect(computeBalanceDelta(-300, { balance: -200 })).toEqual({
      delta: -100,
      up: false,
      show: true,
    });
  });

  it("shows a move from a zero balance", () => {
    expect(computeBalanceDelta(200, { balance: 0 }).show).toBe(true);
  });
});
