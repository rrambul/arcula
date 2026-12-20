import { MovementType } from "@arcula/shared-types";
import { costBasis, markedReturn, movementSign, positionCashflows } from "./position-valuation";

const d = (iso: string) => new Date(iso);

describe("movementSign", () => {
  it("adds an aporte, subtracts a resgate and ignores proventos and marcações", () => {
    expect(movementSign(MovementType.APORTE)).toBe(1);
    expect(movementSign(MovementType.RESGATE)).toBe(-1);
    expect(movementSign(MovementType.PROVENTO)).toBe(0);
    expect(movementSign(MovementType.MARCACAO)).toBe(0);
  });
});

describe("costBasis", () => {
  it("is the opening amount without movements", () => {
    expect(costBasis(10000)).toBe(10000);
    expect(costBasis(10000, [])).toBe(10000);
  });

  it("nets aportes and resgates, leaving proventos and marcações out, rounded to cents", () => {
    const basis = costBasis(10000, [
      { type: MovementType.APORTE, amount: 5000, date: d("2026-01-01") },
      { type: MovementType.APORTE, amount: 3000.5, date: d("2026-02-01") },
      { type: MovementType.RESGATE, amount: 2000, date: d("2026-03-01") },
      { type: MovementType.PROVENTO, amount: 500, date: d("2026-03-01") },
      { type: MovementType.MARCACAO, amount: 999, date: d("2026-03-01") },
    ]);
    expect(basis).toBe(16000.5);
  });

  it("rounds float noise away", () => {
    expect(
      costBasis(0.1, [{ type: MovementType.APORTE, amount: 0.2, date: d("2026-01-01") }]),
    ).toBe(0.3);
  });
});

describe("markedReturn", () => {
  it("reports the gain in cents and as a share of the cost basis", () => {
    expect(markedReturn(10000, 11000)).toEqual({ returnAmount: 1000, returnPercent: 0.1 });
    expect(markedReturn(10000, 9500)).toEqual({ returnAmount: -500, returnPercent: -0.05 });
  });

  it("reports no percentage when nothing was invested", () => {
    expect(markedReturn(0, 100)).toEqual({ returnAmount: 100, returnPercent: 0 });
  });
});

describe("positionCashflows", () => {
  const now = d("2026-04-01");

  it("sends the opening amount and aportes out, resgates and proventos in, and marks the value today", () => {
    const flows = positionCashflows(
      {
        amount: 1000,
        date: d("2025-04-01"),
        currentValue: 1500,
        movements: [
          { type: MovementType.APORTE, amount: 500, date: d("2025-06-01") },
          { type: MovementType.RESGATE, amount: 200, date: d("2025-09-01") },
          { type: MovementType.PROVENTO, amount: 50, date: d("2025-12-01") },
          { type: MovementType.MARCACAO, amount: 1400, date: d("2026-01-01") },
        ],
      },
      now,
    );
    expect(flows).toEqual([
      { date: d("2025-04-01"), amount: -1000 },
      { date: d("2025-06-01"), amount: -500 },
      { date: d("2025-09-01"), amount: 200 },
      { date: d("2025-12-01"), amount: 50 },
      { date: now, amount: 1500 },
    ]);
  });

  it("values an unmarked position at its cost basis, with proventos left out of it", () => {
    const flows = positionCashflows(
      {
        amount: 1000,
        date: d("2025-04-01"),
        currentValue: null,
        movements: [
          { type: MovementType.APORTE, amount: 500, date: d("2025-06-01") },
          { type: MovementType.PROVENTO, amount: 50, date: d("2025-12-01") },
        ],
      },
      now,
    );
    expect(flows[flows.length - 1]).toEqual({ date: now, amount: 1500 });
  });

  it("treats a position loaded without movements as having none", () => {
    expect(positionCashflows({ amount: 1000, date: d("2025-04-01") }, now)).toEqual([
      { date: d("2025-04-01"), amount: -1000 },
      { date: now, amount: 1000 },
    ]);
  });
});

describe("planned movements", () => {
  const planned = {
    type: MovementType.APORTE,
    amount: 5000,
    date: new Date("2027-06-01"),
    isPlanned: true,
  };

  it("leave the cost basis alone", () => {
    expect(
      costBasis(1000, [
        { type: MovementType.APORTE, amount: 500, date: new Date("2026-02-01") },
        planned,
      ]),
    ).toBe(1500);
  });

  it("add no cashflow", () => {
    const flows = positionCashflows(
      { amount: 1000, date: new Date("2026-01-01"), currentValue: 1100, movements: [planned] },
      new Date("2026-07-01"),
    );
    expect(flows).toEqual([
      { date: new Date("2026-01-01"), amount: -1000 },
      { date: new Date("2026-07-01"), amount: 1100 },
    ]);
  });
});
